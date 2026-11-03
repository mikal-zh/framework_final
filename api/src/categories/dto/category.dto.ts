import { ApiProperty } from '@nestjs/swagger';

/**
 * Category as returned by the API.
 */
export class CategoryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Electronics' })
  name!: string;

  @ApiProperty({ example: 'electronics' })
  slug!: string;

  @ApiProperty()
  createdAt!: Date;
}
