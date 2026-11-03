import { ConflictException, Injectable } from '@nestjs/common';
import { Category } from '@prisma/client';
import { slugify } from '../common/utils/slugify';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

/**
 * Product categories, managed by administrators and readable by everyone.
 */
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lists every category in alphabetical order.
   *
   * @returns All categories.
   */
  findAll(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }

  /**
   * Creates a category and derives its slug from the name.
   * A duplicate name or slug raises Prisma P2002, turned into 409 by the global filter.
   *
   * @param createCategoryDto - Category name.
   * @returns The created category.
   */
  create(createCategoryDto: CreateCategoryDto): Promise<Category> {
    return this.prisma.category.create({
      data: {
        name: createCategoryDto.name,
        slug: slugify(createCategoryDto.name),
      },
    });
  }

  /**
   * Renames a category (and its slug).
   * An unknown id raises Prisma P2025, turned into 404 by the global filter.
   *
   * @param categoryId - Category to rename.
   * @param updateCategoryDto - New name.
   * @returns The updated category.
   */
  update(
    categoryId: string,
    updateCategoryDto: UpdateCategoryDto,
  ): Promise<Category> {
    return this.prisma.category.update({
      where: { id: categoryId },
      data: {
        name: updateCategoryDto.name,
        slug: slugify(updateCategoryDto.name),
      },
    });
  }

  /**
   * Deletes a category that no product uses (archived products included).
   * The check is explicit so the client gets a clear 409 instead of a foreign key error.
   *
   * @param categoryId - Category to delete.
   * @returns The deleted category.
   * @throws ConflictException if products still belong to the category.
   */
  async remove(categoryId: string): Promise<Category> {
    const productCount = await this.prisma.product.count({
      where: { categoryId },
    });
    if (productCount > 0) {
      throw new ConflictException(
        `Category is used by ${productCount} product(s)`,
      );
    }
    return this.prisma.category.delete({ where: { id: categoryId } });
  }
}
