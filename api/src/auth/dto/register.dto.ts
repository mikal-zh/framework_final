import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  NormalizeEmail,
  Trim,
} from '../../common/decorators/transform.decorators';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const PASSWORD_STRENGTH_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;
export const REGISTRABLE_ROLES = [Role.CUSTOMER, Role.SELLER] as const;
const NAME_MAX_LENGTH = 100;

/**
 * Body of `POST /auth/register`.
 * ADMIN cannot be chosen here: admins are only created by the seed.
 */
export class RegisterDto {
  @ApiProperty({ example: 'new.user@shopdesk.local' })
  @NormalizeEmail()
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'Password123!',
    description:
      'At least 8 characters with one lower-case letter, one upper-case letter and one digit.',
  })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_STRENGTH_PATTERN, {
    message:
      'password must contain at least one lower-case letter, one upper-case letter and one digit',
  })
  password!: string;

  @ApiProperty({ example: 'Alice Customer' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  fullName!: string;

  @ApiProperty({ enum: REGISTRABLE_ROLES })
  @IsIn(REGISTRABLE_ROLES)
  role!: (typeof REGISTRABLE_ROLES)[number];

  @ApiPropertyOptional({
    example: 'TechHub',
    description: 'Required when role is SELLER.',
  })
  @ValidateIf((dto: RegisterDto) => dto.role === Role.SELLER)
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  storeName?: string;
}
