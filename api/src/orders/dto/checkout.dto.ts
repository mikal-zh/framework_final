import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../common/decorators/transform.decorators';

const ADDRESS_FIELD_MAX_LENGTH = 120;
const POSTAL_CODE_MAX_LENGTH = 12;
const PHONE_PATTERN = /^\+?[0-9 ()-]{6,20}$/;

/**
 * Shipping address entered at checkout. It is copied into the order,
 * so later changes never affect past orders.
 */
export class ShippingAddressDto {
  @ApiProperty({ example: 'Alice Customer' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ADDRESS_FIELD_MAX_LENGTH)
  recipientName!: string;

  @ApiProperty({ example: 'Jl. Teknik Kimia, Keputih' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ADDRESS_FIELD_MAX_LENGTH)
  street!: string;

  @ApiProperty({ example: 'Surabaya' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ADDRESS_FIELD_MAX_LENGTH)
  city!: string;

  @ApiProperty({ example: '60111' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(POSTAL_CODE_MAX_LENGTH)
  postalCode!: string;

  @ApiProperty({ example: '+62 812 3456 7890' })
  @Trim()
  @Matches(PHONE_PATTERN, { message: 'phone must be a valid phone number' })
  phone!: string;
}

/**
 * Body of `POST /orders/checkout`.
 */
export class CheckoutDto {
  @ApiProperty({ type: ShippingAddressDto })
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shippingAddress!: ShippingAddressDto;
}
