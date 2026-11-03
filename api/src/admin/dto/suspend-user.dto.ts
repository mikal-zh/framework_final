import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

/**
 * Body of `PATCH /admin/users/:id/suspend`: `true` suspends the account, `false` reactivates it.
 */
export class SuspendUserDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isSuspended!: boolean;
}
