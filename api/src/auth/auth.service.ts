import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { compare, hash } from 'bcrypt';
import { EnvironmentVariables } from '../config/environment.validation';
import { PrismaService } from '../prisma/prisma.service';
import { PublicUserDto, toPublicUser } from '../users/dto/public-user.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenService } from './refresh-token.service';
import { JwtPayload } from './strategies/jwt.strategy';

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  user: PublicUserDto;
}

/**
 * Business logic of authentication: account creation, credential check and token issuance.
 * HTTP concerns (cookies, status codes) stay in `AuthController`.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly refreshTokenService: RefreshTokenService,
    private readonly configService: ConfigService<EnvironmentVariables, true>,
  ) {}

  /**
   * Creates a CUSTOMER or SELLER account with a bcrypt-hashed password.
   *
   * @param registerDto - Validated registration data.
   * @returns The created user, without its password hash.
   * @throws ConflictException if the email is already used.
   */
  async register(registerDto: RegisterDto): Promise<PublicUserDto> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: registerDto.email },
    });
    if (existingUser !== null) {
      throw new ConflictException('Email is already registered');
    }
    const passwordHash = await hash(
      registerDto.password,
      this.configService.get('BCRYPT_SALT_ROUNDS', { infer: true }),
    );
    const user = await this.prisma.user.create({
      data: {
        email: registerDto.email,
        passwordHash,
        fullName: registerDto.fullName,
        role: registerDto.role,
        storeName: registerDto.role === 'SELLER' ? registerDto.storeName : null,
      },
    });
    return toPublicUser(user);
  }

  /**
   * Checks the credentials and opens a session.
   * The same message is returned for an unknown email and a wrong password,
   * so an attacker cannot discover which emails exist.
   *
   * @param loginDto - Email and password.
   * @returns A new access token, refresh token and the user.
   * @throws UnauthorizedException if the credentials are wrong.
   * @throws ForbiddenException if the account is suspended.
   */
  async login(loginDto: LoginDto): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
    });
    const isPasswordValid =
      user !== null && (await compare(loginDto.password, user.passwordHash));
    if (user === null || !isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.isSuspended) {
      throw new ForbiddenException('Account is suspended');
    }
    return this.createSession(user);
  }

  /**
   * Rotates the refresh token and issues a new access token.
   *
   * @param rawRefreshToken - Token read from the cookie, if any.
   * @returns A new session.
   * @throws UnauthorizedException if the token is missing, invalid, reused, or the user is gone or suspended.
   */
  async refresh(rawRefreshToken: string | undefined): Promise<AuthSession> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }
    const userId = await this.refreshTokenService.rotate(rawRefreshToken);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user === null || user.isSuspended) {
      throw new UnauthorizedException('Session is no longer valid');
    }
    return this.createSession(user);
  }

  /**
   * Closes the session tied to the given refresh token.
   *
   * @param rawRefreshToken - Token read from the cookie, if any.
   */
  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (rawRefreshToken) {
      await this.refreshTokenService.revoke(rawRefreshToken);
    }
  }

  /**
   * Returns the profile of the authenticated user.
   *
   * @param userId - Id taken from the verified JWT.
   * @returns The public user.
   */
  async getProfile(userId: string): Promise<PublicUserDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return toPublicUser(user);
  }

  /**
   * Signs an access token and issues a refresh token for the user.
   *
   * @param user - User who is logging in.
   * @returns Both tokens and the public user.
   */
  private async createSession(user: User): Promise<AuthSession> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    const issuedRefreshToken = await this.refreshTokenService.issue(user.id);
    return {
      accessToken,
      refreshToken: issuedRefreshToken.rawToken,
      refreshTokenExpiresAt: issuedRefreshToken.expiresAt,
      user: toPublicUser(user),
    };
  }
}
