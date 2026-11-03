import { ApiProperty } from '@nestjs/swagger';

/**
 * Pagination metadata returned with every paginated list (documentation class for Swagger).
 */
export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 12 })
  limit!: number;

  @ApiProperty({ example: 42 })
  totalItems!: number;

  @ApiProperty({ example: 4 })
  totalPages!: number;
}
