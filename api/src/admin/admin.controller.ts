import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import type { PaginatedResponse } from '../common/utils/pagination';
import { PublicUserDto } from '../users/dto/public-user.dto';
import { AdminService } from './admin.service';
import { AdminUserQueryDto } from './dto/admin-user-query.dto';
import { PaginatedUsersDto } from './dto/paginated-users.dto';
import { SuspendUserDto } from './dto/suspend-user.dto';

/**
 * Administration endpoints, reserved to the ADMIN role.
 */
@ApiTags('Admin')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Only administrators' })
@Roles(Role.ADMIN)
@Controller('admin/users')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  /**
   * Lists every user account.
   *
   * @param query - Search, role filter and pagination.
   * @returns One page of users.
   */
  @Get()
  @ApiOkResponse({ type: PaginatedUsersDto })
  findUsers(
    @Query() query: AdminUserQueryDto,
  ): Promise<PaginatedResponse<PublicUserDto>> {
    return this.adminService.findUsers(query);
  }

  /**
   * Suspends or reactivates a user.
   *
   * @param targetUserId - Account to change.
   * @param currentUser - Authenticated administrator.
   * @param suspendUserDto - New suspension state.
   * @returns The updated user.
   */
  @Patch(':id/suspend')
  @ApiOkResponse({ type: PublicUserDto })
  @ApiBadRequestResponse({ description: 'Cannot suspend yourself' })
  @ApiNotFoundResponse({ description: 'User not found' })
  setSuspension(
    @Param('id', ParseUUIDPipe) targetUserId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() suspendUserDto: SuspendUserDto,
  ): Promise<PublicUserDto> {
    return this.adminService.setSuspension(
      targetUserId,
      suspendUserDto.isSuspended,
      currentUser.id,
    );
  }
}
