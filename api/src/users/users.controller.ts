import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import type { AuthUser } from '../common/current-user.decorator';
import { PaginationQueryDto } from '../common/pagination.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** GET /users — searches the other users. */
  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: UserQueryDto) {
    return this.usersService.findAll(user.id, query);
  }

  /** GET /users/:id — a user's public profile. */
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) userId: string) {
    return this.usersService.findOne(userId);
  }

  /** GET /users/:id/tasks — a user's public tasks (read-only). */
  @Get(':id/tasks')
  findPublicTasks(
    @Param('id', ParseUUIDPipe) userId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.usersService.findPublicTasks(userId, query);
  }
}
