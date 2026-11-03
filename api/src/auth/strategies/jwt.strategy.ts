import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { EnvironmentVariables } from '../../config/environment.validation';
import { PrismaService } from '../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

/**
 * Passport strategy that verifies the `Authorization: Bearer <token>` header.
 * After the signature check, the user is reloaded from the database so that a deleted
 * or suspended account loses access immediately, without waiting for the token to expire.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService<EnvironmentVariables, true>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_ACCESS_SECRET', { infer: true }),
    });
  }

  /**
   * Called by Passport once the token signature and expiry are valid.
   * The returned object becomes `request.user`.
   *
   * @param payload - Decoded JWT payload.
   * @returns The authenticated user.
   * @throws UnauthorizedException if the user no longer exists.
   * @throws ForbiddenException if the user is suspended.
   */
  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (user === null) {
      throw new UnauthorizedException('User no longer exists');
    }
    if (user.isSuspended) {
      throw new ForbiddenException('Account is suspended');
    }
    return { id: user.id, email: user.email, role: user.role };
  }
}
