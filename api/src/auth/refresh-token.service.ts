import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { MILLISECONDS_PER_DAY } from '../common/constants';
import { EnvironmentVariables } from '../config/environment.validation';
import { PrismaService } from '../prisma/prisma.service';

const REFRESH_TOKEN_BYTE_LENGTH = 64;

export interface IssuedRefreshToken {
  rawToken: string;
  expiresAt: Date;
}

/**
 * Creates, rotates and revokes refresh tokens.
 *
 * A refresh token is an opaque random string (not a JWT). Only its SHA-256 hash is stored,
 * so a database leak does not reveal usable tokens. bcrypt is not used here because it only
 * reads the first 72 bytes of its input.
 */
@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<EnvironmentVariables, true>,
  ) {}

  /**
   * Generates a new refresh token for a user and stores its hash.
   *
   * @param userId - Owner of the token.
   * @returns The raw token (to put in the cookie) and its expiry date.
   */
  async issue(userId: string): Promise<IssuedRefreshToken> {
    const rawToken = randomBytes(REFRESH_TOKEN_BYTE_LENGTH).toString(
      'base64url',
    );
    const expiresAt = this.computeExpiryDate();
    await this.prisma.refreshToken.create({
      data: { userId, tokenHash: hashToken(rawToken), expiresAt },
    });
    return { rawToken, expiresAt };
  }

  /**
   * Exchanges a valid refresh token for a new one (rotation): the old token is revoked
   * and can never be used again.
   *
   * If a token that was already revoked is presented, someone is replaying a stolen token:
   * every token of the user is revoked so the attacker and the victim are both logged out.
   *
   * @param rawToken - Token read from the `refresh_token` cookie.
   * @returns The id of the token owner.
   * @throws UnauthorizedException if the token is unknown, expired or already used.
   */
  async rotate(rawToken: string): Promise<string> {
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
    });
    if (storedToken === null || storedToken.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const revokeResult = await this.prisma.refreshToken.updateMany({
      where: { id: storedToken.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revokeResult.count === 0) {
      await this.revokeAllForUser(storedToken.userId);
      throw new UnauthorizedException('Refresh token reuse detected');
    }
    return storedToken.userId;
  }

  /**
   * Revokes one token (logout). Unknown or already revoked tokens are ignored.
   *
   * @param rawToken - Token read from the `refresh_token` cookie.
   */
  async revoke(rawToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Revokes every active token of a user (token theft, account suspension).
   *
   * @param userId - User whose sessions are closed.
   */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Computes when a token issued now expires, from `REFRESH_TOKEN_TTL_DAYS`.
   *
   * @returns The expiry date.
   */
  private computeExpiryDate(): Date {
    const ttlInDays = this.configService.get('REFRESH_TOKEN_TTL_DAYS', {
      infer: true,
    });
    return new Date(Date.now() + ttlInDays * MILLISECONDS_PER_DAY);
  }
}

/**
 * Hashes a raw refresh token with SHA-256.
 *
 * @param rawToken - The token as sent by the client.
 * @returns Hex-encoded hash, as stored in `RefreshToken.tokenHash`.
 */
export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}
