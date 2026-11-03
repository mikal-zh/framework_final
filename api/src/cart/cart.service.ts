import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cart, CartItem } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProductPresenter } from '../products/product-presenter.service';
import {
  PRODUCT_RELATIONS_WITH_COVER_IMAGE,
  VISIBLE_PRODUCT_FILTER,
} from '../products/product.queries';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { CartDto } from './dto/cart.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

/**
 * Shopping cart of a customer. A cart is created automatically on first use,
 * and holds at most one line per product.
 */
@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productPresenter: ProductPresenter,
  ) {}

  /**
   * Returns the cart with each line total and the cart total.
   *
   * @param customerId - Authenticated customer.
   * @returns The cart.
   */
  async getCart(customerId: string): Promise<CartDto> {
    const cart = await this.findOrCreateCart(customerId);
    const items = await this.prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: {
        product: {
          include: {
            ...PRODUCT_RELATIONS_WITH_COVER_IMAGE,
            seller: {
              select: { id: true, storeName: true, isSuspended: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    const presentedItems = items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      lineTotalInCents: item.product.priceInCents * item.quantity,
      isAvailable:
        !item.product.isArchived &&
        !item.product.seller.isSuspended &&
        item.product.stockQuantity >= item.quantity,
      product: this.productPresenter.present(item.product),
    }));
    return {
      id: cart.id,
      items: presentedItems,
      itemCount: presentedItems.reduce(
        (runningCount, item) => runningCount + item.quantity,
        0,
      ),
      totalInCents: presentedItems.reduce(
        (runningTotal, item) => runningTotal + item.lineTotalInCents,
        0,
      ),
    };
  }

  /**
   * Adds a product to the cart, or increases its quantity if it is already there.
   *
   * @param customerId - Authenticated customer.
   * @param addCartItemDto - Product and quantity to add.
   * @returns The updated cart.
   * @throws NotFoundException if the product is unknown, archived or its seller is suspended.
   * @throws ConflictException if the total quantity would exceed the stock.
   */
  async addItem(
    customerId: string,
    addCartItemDto: AddCartItemDto,
  ): Promise<CartDto> {
    const cart = await this.findOrCreateCart(customerId);
    const product = await this.findPurchasableProductOrThrow(
      addCartItemDto.productId,
    );
    const existingItem = await this.prisma.cartItem.findUnique({
      where: {
        cartId_productId: { cartId: cart.id, productId: product.id },
      },
    });
    const newQuantity = (existingItem?.quantity ?? 0) + addCartItemDto.quantity;
    assertQuantityInStock(newQuantity, product.stockQuantity);
    await this.prisma.cartItem.upsert({
      where: {
        cartId_productId: { cartId: cart.id, productId: product.id },
      },
      create: { cartId: cart.id, productId: product.id, quantity: newQuantity },
      update: { quantity: newQuantity },
    });
    return this.getCart(customerId);
  }

  /**
   * Replaces the quantity of a cart line.
   *
   * @param customerId - Authenticated customer.
   * @param cartItemId - Line to change.
   * @param updateCartItemDto - New quantity.
   * @returns The updated cart.
   * @throws NotFoundException if the line is not in this customer's cart.
   * @throws ConflictException if the quantity exceeds the stock.
   */
  async updateItem(
    customerId: string,
    cartItemId: string,
    updateCartItemDto: UpdateCartItemDto,
  ): Promise<CartDto> {
    const cartItem = await this.findOwnedCartItemOrThrow(
      customerId,
      cartItemId,
    );
    const product = await this.findPurchasableProductOrThrow(
      cartItem.productId,
    );
    assertQuantityInStock(updateCartItemDto.quantity, product.stockQuantity);
    await this.prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity: updateCartItemDto.quantity },
    });
    return this.getCart(customerId);
  }

  /**
   * Removes one line from the cart.
   *
   * @param customerId - Authenticated customer.
   * @param cartItemId - Line to remove.
   * @returns The updated cart.
   * @throws NotFoundException if the line is not in this customer's cart.
   */
  async removeItem(customerId: string, cartItemId: string): Promise<CartDto> {
    await this.findOwnedCartItemOrThrow(customerId, cartItemId);
    await this.prisma.cartItem.delete({ where: { id: cartItemId } });
    return this.getCart(customerId);
  }

  /**
   * Removes every line from the cart.
   *
   * @param customerId - Authenticated customer.
   * @returns The empty cart.
   */
  async clear(customerId: string): Promise<CartDto> {
    const cart = await this.findOrCreateCart(customerId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return this.getCart(customerId);
  }

  /**
   * Returns the customer's cart, creating it on first access.
   *
   * @param customerId - Authenticated customer.
   * @returns The cart row.
   */
  private findOrCreateCart(customerId: string): Promise<Cart> {
    return this.prisma.cart.upsert({
      where: { customerId },
      create: { customerId },
      update: {},
    });
  }

  /**
   * Loads a cart line that belongs to the customer.
   * Cart lines are private, so a line of another customer gives 404 (its existence is not revealed).
   *
   * @param customerId - Authenticated customer.
   * @param cartItemId - Line id.
   * @returns The cart line.
   * @throws NotFoundException otherwise.
   */
  private async findOwnedCartItemOrThrow(
    customerId: string,
    cartItemId: string,
  ): Promise<CartItem> {
    const cartItem = await this.prisma.cartItem.findFirst({
      where: { id: cartItemId, cart: { customerId } },
    });
    if (cartItem === null) {
      throw new NotFoundException('Cart item not found');
    }
    return cartItem;
  }

  /**
   * Loads a product that can currently be bought.
   *
   * @param productId - Product id.
   * @returns The product.
   * @throws NotFoundException if it is unknown, archived or its seller is suspended.
   */
  private async findPurchasableProductOrThrow(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, ...VISIBLE_PRODUCT_FILTER },
    });
    if (product === null) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }
}

/**
 * Refuses a quantity larger than the available stock.
 *
 * @param requestedQuantity - Quantity the line would have.
 * @param stockQuantity - Units currently in stock.
 * @throws ConflictException when the stock is insufficient.
 */
function assertQuantityInStock(
  requestedQuantity: number,
  stockQuantity: number,
): void {
  if (requestedQuantity > stockQuantity) {
    throw new ConflictException(
      `Only ${stockQuantity} unit(s) in stock, ${requestedQuantity} requested`,
    );
  }
}
