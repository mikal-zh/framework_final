import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { AttachmentsController } from './attachments.controller';
import { AttachmentsService } from './attachments.service';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [CategoriesModule],
  controllers: [TasksController, AttachmentsController],
  providers: [TasksService, AttachmentsService],
})
export class TasksModule {}
