import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto';
import { PublicUserDto } from '../../users/dto/public-user.dto';

/**
 * One page of users, as returned by `GET /admin/users` (documentation class for Swagger).
 */
export class PaginatedUsersDto {
  @ApiProperty({ type: [PublicUserDto] })
  data!: PublicUserDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
