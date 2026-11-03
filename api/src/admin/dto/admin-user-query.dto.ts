import { ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/decorators/transform.decorators';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

const SEARCH_MAX_LENGTH = 100;

/**
 * Query string of `GET /admin/users`.
 */
export class AdminUserQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Email, full name or store name' })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
