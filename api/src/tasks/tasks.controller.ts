import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import type { AuthUser } from '../common/current-user.decorator';
import { CreateTaskDto } from './dto/create-task.dto';
import { TaskQueryDto } from './dto/task-query.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
@UseGuards(AuthGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  /** GET /tasks — my tasks, searched, filtered and paginated. */
  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: TaskQueryDto) {
    return this.tasksService.findAll(user.id, query);
  }

  /** GET /tasks/:id — one task (mine, or a public one). */
  @Get(':id')
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) taskId: string,
  ) {
    return this.tasksService.findOne(user.id, taskId);
  }

  /** POST /tasks — creates a task. */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskDto) {
    return this.tasksService.create(user.id, dto);
  }

  /** PATCH /tasks/:id — edits a task. */
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(user.id, taskId, dto);
  }

  /** PATCH /tasks/:id/toggle — marks a task as done or not done. */
  @Patch(':id/toggle')
  toggle(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) taskId: string,
  ) {
    return this.tasksService.toggle(user.id, taskId);
  }

  /** DELETE /tasks/:id — deletes a task. */
  @Delete(':id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) taskId: string,
  ) {
    return this.tasksService.remove(user.id, taskId);
  }
}
