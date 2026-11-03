import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  ToBoolean,
  Trim,
} from '../../../common/decorators/transform.decorators';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const SEARCH_MAX_LENGTH = 100;

/**
 * Query string of `GET /seller/inventory`.
 */
export class InventoryQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Only products below the alert threshold',
  })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  lowStockOnly?: boolean;

  @ApiPropertyOptional({ description: 'Searched in name and SKU' })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string;
}
