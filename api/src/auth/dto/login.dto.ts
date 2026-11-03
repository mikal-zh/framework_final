import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { NormalizeEmail } from '../../common/decorators/transform.decorators';

/**
 * Body of `POST /auth/login`.
 */
export class LoginDto {
  @ApiProperty({ example: 'alice@shopdesk.local' })
  @NormalizeEmail()
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Password123!' })
  @IsString()
  @IsNotEmpty()
  password!: string;
}
