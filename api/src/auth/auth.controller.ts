import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import {
  REFRESH_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_PATH,
} from '../common/constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { PublicUserDto } from '../users/dto/public-user.dto';
import { AuthService, AuthSession } from './auth.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

/**
 * Authentication endpoints. The access token is returned in the body,
 * the refresh token only in an httpOnly cookie (unreadable by JavaScript, so safe from XSS).
 */
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Creates a customer or seller account.
   *
   * @param registerDto - Registration data.
   * @returns The created user.
   */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  @ApiCreatedResponse({ type: PublicUserDto })
  @ApiConflictResponse({ description: 'Email already registered' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts' })
  register(@Body() registerDto: RegisterDto): Promise<PublicUserDto> {
    return this.authService.register(registerDto);
  }

  /**
   * Logs in, returns an access token and sets the refresh token cookie.
   *
   * @param loginDto - Email and password.
   * @param response - Express response, used to set the cookie.
   * @returns Access token and user.
   */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  @ApiForbiddenResponse({ description: 'Account suspended' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts' })
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.authService.login(loginDto);
    return this.sendSession(session, response);
  }

  /**
   * Exchanges the refresh token cookie for a new access token (and a new refresh token).
   *
   * @param request - Express request, used to read the cookie.
   * @param response - Express response, used to set the new cookie.
   * @returns New access token and user.
   */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth()
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Missing, invalid, expired or reused refresh token',
  })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.authService.refresh(readRefreshCookie(request));
    return this.sendSession(session, response);
  }

  /**
   * Revokes the refresh token and clears its cookie.
   * Public on purpose: a user whose access token has expired must still be able to log out.
   *
   * @param request - Express request, used to read the cookie.
   * @param response - Express response, used to clear the cookie.
   */
  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiNoContentResponse({ description: 'Logged out' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.logout(readRefreshCookie(request));
    response.clearCookie(REFRESH_TOKEN_COOKIE_NAME, buildCookieOptions());
  }

  /**
   * Returns the profile of the logged-in user.
   *
   * @param currentUser - User extracted from the access token.
   * @returns The public user.
   */
  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ type: PublicUserDto })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  me(@CurrentUser() currentUser: AuthenticatedUser): Promise<PublicUserDto> {
    return this.authService.getProfile(currentUser.id);
  }

  /**
   * Puts the refresh token in its cookie and returns the rest of the session in the body.
   *
   * @param session - Session created by the service.
   * @param response - Express response.
   * @returns The body sent to the client.
   */
  private sendSession(
    session: AuthSession,
    response: Response,
  ): AuthResponseDto {
    response.cookie(REFRESH_TOKEN_COOKIE_NAME, session.refreshToken, {
      ...buildCookieOptions(),
      expires: session.refreshTokenExpiresAt,
    });
    return { accessToken: session.accessToken, user: session.user };
  }
}

/**
 * Cookie settings shared by `cookie()` and `clearCookie()` (the browser only clears a cookie
 * when path and flags match the ones used to create it).
 *
 * @returns Options for the refresh token cookie.
 */
function buildCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: REFRESH_TOKEN_COOKIE_PATH,
  };
}

/**
 * Reads the refresh token cookie parsed by `cookie-parser`.
 *
 * @param request - Express request.
 * @returns The raw token, or `undefined` when the cookie is absent.
 */
function readRefreshCookie(request: Request): string | undefined {
  const cookies = request.cookies as Record<string, string | undefined>;
  return cookies[REFRESH_TOKEN_COOKIE_NAME];
}
