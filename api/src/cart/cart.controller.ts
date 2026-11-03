import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { CartDto } from './dto/cart.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

/**
 * Cart endpoints, reserved to customers. Every route returns the full updated cart
 * so the frontend can refresh its display with a single response.
 */
@ApiTags('Cart')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Only customers have a cart' })
@Roles(Role.CUSTOMER)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  /**
   * Returns the cart of the logged-in customer.
   *
   * @param currentUser - Authenticated customer.
   * @returns The cart.
   */
  @Get()
  @ApiOkResponse({ type: CartDto })
  getCart(@CurrentUser() currentUser: AuthenticatedUser): Promise<CartDto> {
    return this.cartService.getCart(currentUser.id);
  }

  /**
   * Adds a product to the cart.
   *
   * @param currentUser - Authenticated customer.
   * @param addCartItemDto - Product and quantity.
   * @returns The updated cart.
   */
  @Post('items')
  @ApiCreatedResponse({ type: CartDto })
  @ApiNotFoundResponse({ description: 'Product not available' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  addItem(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() addCartItemDto: AddCartItemDto,
  ): Promise<CartDto> {
    return this.cartService.addItem(currentUser.id, addCartItemDto);
  }

  /**
   * Changes the quantity of a cart line.
   *
   * @param currentUser - Authenticated customer.
   * @param cartItemId - Line to change.
   * @param updateCartItemDto - New quantity.
   * @returns The updated cart.
   */
  @Patch('items/:id')
  @ApiOkResponse({ type: CartDto })
  @ApiNotFoundResponse({ description: 'Cart item not found' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  updateItem(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) cartItemId: string,
    @Body() updateCartItemDto: UpdateCartItemDto,
  ): Promise<CartDto> {
    return this.cartService.updateItem(
      currentUser.id,
      cartItemId,
      updateCartItemDto,
    );
  }

  /**
   * Removes a line from the cart.
   *
   * @param currentUser - Authenticated customer.
   * @param cartItemId - Line to remove.
   * @returns The updated cart.
   */
  @Delete('items/:id')
  @ApiOkResponse({ type: CartDto })
  @ApiNotFoundResponse({ description: 'Cart item not found' })
  removeItem(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) cartItemId: string,
  ): Promise<CartDto> {
    return this.cartService.removeItem(currentUser.id, cartItemId);
  }

  /**
   * Empties the cart.
   *
   * @param currentUser - Authenticated customer.
   * @returns The empty cart.
   */
  @Delete()
  @ApiOkResponse({ type: CartDto })
  clear(@CurrentUser() currentUser: AuthenticatedUser): Promise<CartDto> {
    return this.cartService.clear(currentUser.id);
  }
}
