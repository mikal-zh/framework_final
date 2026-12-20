import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../common/pagination.dto';
import { toPage } from '../common/paginate';
import { PrismaService } from '../prisma/prisma.service';
import { UserQueryDto } from './dto/user-query.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lists the other users (name only, never email or password), with their number of public tasks. */
  async findAll(currentUserId: string, query: UserQueryDto) {
    const where: Prisma.UserWhereInput = { id: { not: currentUserId } };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          _count: { select: { tasks: { where: { isPublic: true } } } },
        },
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return toPage(users, total, query.page, query.limit);
  }

  /** Returns the id and name of a user (404 if not found). */
  async findOne(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  /** Lists the public tasks of a user. Private tasks are never returned. */
  async findPublicTasks(userId: string, query: PaginationQueryDto) {
    await this.findOne(userId);
    const where = { userId, isPublic: true };
    const [tasks, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        include: { category: { select: { id: true, name: true } } },
        orderBy: [
          { dueDate: { sort: 'asc', nulls: 'last' } },
          { createdAt: 'desc' },
        ],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.task.count({ where }),
    ]);
    return toPage(tasks, total, query.page, query.limit);
  }
}
