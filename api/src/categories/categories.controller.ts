import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CategoriesService } from './categories.service';
import { CategoryDto } from './dto/category.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

/**
 * Category endpoints: public read, admin-only write.
 */
@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  /**
   * Lists all categories.
   *
   * @returns Every category, sorted by name.
   */
  @Public()
  @Get()
  @ApiOkResponse({ type: [CategoryDto] })
  findAll(): Promise<CategoryDto[]> {
    return this.categoriesService.findAll();
  }

  /**
   * Creates a category.
   *
   * @param createCategoryDto - Category name.
   * @returns The created category.
   */
  @Roles(Role.ADMIN)
  @Post()
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: CategoryDto })
  @ApiForbiddenResponse({ description: 'Only admins can manage categories' })
  @ApiConflictResponse({ description: 'Category name already exists' })
  create(@Body() createCategoryDto: CreateCategoryDto): Promise<CategoryDto> {
    return this.categoriesService.create(createCategoryDto);
  }

  /**
   * Renames a category.
   *
   * @param categoryId - Category to rename.
   * @param updateCategoryDto - New name.
   * @returns The updated category.
   */
  @Roles(Role.ADMIN)
  @Patch(':id')
  @ApiBearerAuth()
  @ApiOkResponse({ type: CategoryDto })
  @ApiNotFoundResponse({ description: 'Category not found' })
  @ApiConflictResponse({ description: 'Category name already exists' })
  update(
    @Param('id', ParseUUIDPipe) categoryId: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    return this.categoriesService.update(categoryId, updateCategoryDto);
  }

  /**
   * Deletes an unused category.
   *
   * @param categoryId - Category to delete.
   * @returns The deleted category.
   */
  @Roles(Role.ADMIN)
  @Delete(':id')
  @ApiBearerAuth()
  @ApiOkResponse({ type: CategoryDto })
  @ApiNotFoundResponse({ description: 'Category not found' })
  @ApiConflictResponse({ description: 'Category still contains products' })
  remove(@Param('id', ParseUUIDPipe) categoryId: string): Promise<CategoryDto> {
    return this.categoriesService.remove(categoryId);
  }
}
