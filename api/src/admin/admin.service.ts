import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RefreshTokenService } from '../auth/refresh-token.service';
import {
  buildPaginatedResponse,
  computeSkip,
  PaginatedResponse,
} from '../common/utils/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { PublicUserDto, toPublicUser } from '../users/dto/public-user.dto';
import { AdminUserQueryDto } from './dto/admin-user-query.dto';

/**
 * User moderation for administrators.
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  /**
   * Lists users with search, role filter and pagination, newest accounts first.
   *
   * @param query - Search, role and pagination.
   * @returns One page of public users (never the password hash).
   */
  async findUsers(
    query: AdminUserQueryDto,
  ): Promise<PaginatedResponse<PublicUserDto>> {
    const where: Prisma.UserWhereInput = {
      role: query.role,
      ...(query.search && {
        OR: [
          { email: { contains: query.search, mode: 'insensitive' } },
          { fullName: { contains: query.search, mode: 'insensitive' } },
          { storeName: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [users, totalItems] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { email: 'asc' }],
        skip: computeSkip(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return buildPaginatedResponse(
      users.map(toPublicUser),
      totalItems,
      query.page,
      query.limit,
    );
  }

  /**
   * Suspends or reactivates an account.
   * Suspending also revokes every refresh token, and the JWT strategy rejects the
   * still-valid access tokens on the next request: the user is logged out everywhere at once.
   * A suspended seller's products disappear from the catalogue automatically.
   *
   * @param targetUserId - Account to change.
   * @param isSuspended - New suspension state.
   * @param adminId - Administrator performing the action.
   * @returns The updated user.
   * @throws BadRequestException if an administrator tries to suspend their own account.
   */
  async setSuspension(
    targetUserId: string,
    isSuspended: boolean,
    adminId: string,
  ): Promise<PublicUserDto> {
    if (targetUserId === adminId && isSuspended) {
      throw new BadRequestException('You cannot suspend your own account');
    }
    const user = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { isSuspended },
    });
    if (isSuspended) {
      await this.refreshTokenService.revokeAllForUser(targetUserId);
    }
    return toPublicUser(user);
  }
}
