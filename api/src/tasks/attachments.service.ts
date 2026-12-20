import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteStoredFile, withUrl } from './attachment-url';
import { TasksService } from './tasks.service';

@Injectable()
export class AttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
  ) {}

  /** Saves an uploaded file as an attachment of one of the user's tasks. */
  async add(userId: string, taskId: string, file: Express.Multer.File) {
    try {
      await this.tasksService.findTaskOrFail(taskId, userId);
    } catch (error) {
      await deleteStoredFile(file.filename);
      throw error;
    }

    const attachment = await this.prisma.attachment.create({
      data: {
        storedName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        taskId,
      },
    });
    return withUrl(attachment);
  }

  /** Deletes an attachment of one of the user's tasks, file included. */
  async remove(userId: string, taskId: string, attachmentId: string) {
    await this.tasksService.findTaskOrFail(taskId, userId);
    const attachment = await this.prisma.attachment.findFirst({
      where: { id: attachmentId, taskId },
    });
    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    await deleteStoredFile(attachment.storedName);
    await this.prisma.attachment.delete({ where: { id: attachmentId } });
    return { deleted: true };
  }
}
