import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lists the user's categories by name, with their number of tasks. */
  findAll(userId: string) {
    return this.prisma.category.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { tasks: true } } },
    });
  }

  /** Creates a category (409 if the user already has one with this name). */
  async create(userId: string, dto: CategoryDto) {
    await this.assertNameIsFree(userId, dto.name);
    return this.prisma.category.create({ data: { name: dto.name, userId } });
  }

  /** Renames one of the user's categories. */
  async update(userId: string, categoryId: string, dto: CategoryDto) {
    await this.findOwnedOrFail(userId, categoryId);
    await this.assertNameIsFree(userId, dto.name);
    return this.prisma.category.update({
      where: { id: categoryId },
      data: { name: dto.name },
    });
  }

  /** Deletes one of the user's categories; its tasks are kept without a category. */
  async remove(userId: string, categoryId: string) {
    await this.findOwnedOrFail(userId, categoryId);
    await this.prisma.category.delete({ where: { id: categoryId } });
    return { deleted: true };
  }

  /** Returns the category if it belongs to the user, otherwise throws 404. */
  async findOwnedOrFail(userId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, userId },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  /** Throws 409 if the user already has a category with this name. */
  private async assertNameIsFree(userId: string, name: string) {
    const existingCategory = await this.prisma.category.findFirst({
      where: { userId, name },
    });
    if (existingCategory) {
      throw new ConflictException('A category with this name already exists');
    }
  }
}
