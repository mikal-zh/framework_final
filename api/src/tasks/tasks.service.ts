import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Attachment, Prisma } from '@prisma/client';
import { CategoriesService } from '../categories/categories.service';
import { toPage } from '../common/paginate';
import { PrismaService } from '../prisma/prisma.service';
import { deleteStoredFile, withUrl } from './attachment-url';
import { CreateTaskDto } from './dto/create-task.dto';
import { TaskQueryDto } from './dto/task-query.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

const TASK_DETAILS = {
  category: { select: { id: true, name: true } },
  attachments: { orderBy: { createdAt: 'asc' } },
  user: { select: { id: true, name: true } },
} satisfies Prisma.TaskInclude;

/** Converts a YYYY-MM-DD string to a Date, keeping undefined (not sent) and null (cleared). */
function toDueDate(dueDate: string | null | undefined) {
  if (dueDate === undefined) {
    return undefined;
  }
  return dueDate === null ? null : new Date(dueDate);
}

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categoriesService: CategoriesService,
  ) {}

  /** Creates a task for the user, in one of their categories if given. */
  async create(userId: string, dto: CreateTaskDto) {
    if (dto.categoryId) {
      await this.categoriesService.findOwnedOrFail(userId, dto.categoryId);
    }
    const task = await this.prisma.task.create({
      data: { ...dto, dueDate: toDueDate(dto.dueDate), userId },
      include: TASK_DETAILS,
    });
    return this.withAttachmentUrls(task);
  }

  /** Lists the user's tasks with search, filters and pagination. */
  async findAll(userId: string, query: TaskQueryDto) {
    const where = this.buildWhere(userId, query);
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

  /** Returns one task with its details; other users can read it only if it is public. */
  async findOne(userId: string, taskId: string) {
    await this.findTaskOrFail(taskId, userId, { allowPublic: true });
    const task = await this.prisma.task.findUniqueOrThrow({
      where: { id: taskId },
      include: TASK_DETAILS,
    });
    return this.withAttachmentUrls(task);
  }

  /** Updates one of the user's tasks. */
  async update(userId: string, taskId: string, dto: UpdateTaskDto) {
    await this.findTaskOrFail(taskId, userId);
    if (dto.categoryId) {
      await this.categoriesService.findOwnedOrFail(userId, dto.categoryId);
    }
    const task = await this.prisma.task.update({
      where: { id: taskId },
      data: { ...dto, dueDate: toDueDate(dto.dueDate) },
      include: TASK_DETAILS,
    });
    return this.withAttachmentUrls(task);
  }

  /** Marks the task as done if it was not, and as not done if it was. */
  async toggle(userId: string, taskId: string) {
    const task = await this.findTaskOrFail(taskId, userId);
    return this.prisma.task.update({
      where: { id: taskId },
      data: { isCompleted: !task.isCompleted },
    });
  }

  /** Deletes the task and the files of its attachments. */
  async remove(userId: string, taskId: string) {
    await this.findTaskOrFail(taskId, userId);
    const attachments = await this.prisma.attachment.findMany({
      where: { taskId },
    });
    await Promise.all(
      attachments.map((attachment) => deleteStoredFile(attachment.storedName)),
    );
    await this.prisma.task.delete({ where: { id: taskId } });
    return { deleted: true };
  }

  /**
   * The access rule used everywhere: 404 if the task does not exist,
   * 403 if it belongs to someone else (unless it is public and we only read it).
   */
  async findTaskOrFail(
    taskId: string,
    userId: string,
    options = { allowPublic: false },
  ) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    const isOwner = task.userId === userId;
    const canRead = options.allowPublic && task.isPublic;
    if (!isOwner && !canRead) {
      throw new ForbiddenException('This task belongs to another user');
    }
    return task;
  }

  /** Builds the Prisma filter: always my tasks, plus one condition per filter given. */
  private buildWhere(
    userId: string,
    query: TaskQueryDto,
  ): Prisma.TaskWhereInput {
    const where: Prisma.TaskWhereInput = { userId };
    if (query.search) {
      where.title = { contains: query.search, mode: 'insensitive' };
    }
    if (query.priority) {
      where.priority = query.priority;
    }
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (query.status) {
      where.isCompleted = query.status === 'done';
    }
    if (query.dueFrom || query.dueTo) {
      where.dueDate = {
        gte: query.dueFrom ? new Date(query.dueFrom) : undefined,
        lte: query.dueTo ? new Date(query.dueTo) : undefined,
      };
    }
    return where;
  }

  /** Replaces each attachment by the same attachment with its URL. */
  private withAttachmentUrls<T extends { attachments: Attachment[] }>(task: T) {
    return { ...task, attachments: task.attachments.map(withUrl) };
  }
}
