import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role, User } from '@prisma/client';

/**
 * User data that is safe to send to clients (never contains the password hash).
 */
export class PublicUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'alice@shopdesk.local' })
  email!: string;

  @ApiProperty({ example: 'Alice Customer' })
  fullName!: string;

  @ApiProperty({ enum: Role })
  role!: Role;

  @ApiPropertyOptional({ example: 'TechHub', nullable: true })
  storeName!: string | null;

  @ApiProperty()
  isSuspended!: boolean;

  @ApiProperty()
  createdAt!: Date;
}

/**
 * Removes every sensitive or internal field from a user row.
 *
 * @param user - Full user row from the database.
 * @returns The public representation of the user.
 */
export function toPublicUser(user: User): PublicUserDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    storeName: user.storeName,
    isSuspended: user.isSuspended,
    createdAt: user.createdAt,
  };
}
