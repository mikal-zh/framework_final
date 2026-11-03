import { CreateCategoryDto } from './create-category.dto';

/**
 * Body of `PATCH /categories/:id`. A category only has a name, so renaming requires it.
 */
export class UpdateCategoryDto extends CreateCategoryDto {}
