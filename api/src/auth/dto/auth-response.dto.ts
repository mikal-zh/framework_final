import { ApiProperty } from '@nestjs/swagger';
import { PublicUserDto } from '../../users/dto/public-user.dto';

/**
 * Response of login and refresh. The refresh token itself is never in the body:
 * it travels only in the httpOnly `refresh_token` cookie.
 */
export class AuthResponseDto {
  @ApiProperty({
    description: 'Short-lived JWT to send as `Authorization: Bearer <token>`.',
  })
  accessToken!: string;

  @ApiProperty({ type: PublicUserDto })
  user!: PublicUserDto;
}
