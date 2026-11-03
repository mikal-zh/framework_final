import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrderStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  OrderPlacedEvent,
  SHOP_EVENTS,
  StockLowEvent,
} from '../events/shop-events';
import { PrismaService } from '../prisma/prisma.service';
import { StockAlertService } from '../products/stock-alert.service';
import { CheckoutDto, ShippingAddressDto } from './dto/checkout.dto';
import { CheckoutResultDto, CreatedOrderDto } from './dto/checkout-result.dto';
import { OrderNumberGenerator } from './order-number.generator';

const CART_ITEMS_WITH_PRODUCT = {
  items: {
    include: {
      product: {
        include: { seller: { select: { storeName: true, isSuspended: true } } },
      },
    },
  },
} satisfies Prisma.CartInclude;

const CHECKOUT_TRANSACTION_TIMEOUT_MS = 10_000;

type CartLine = Prisma.CartItemGetPayload<{
  include: (typeof CART_ITEMS_WITH_PRODUCT)['items']['include'];
}>;

/**
 * Turns the customer's cart into orders. This is the core business transaction of the shop.
 *
 * Everything runs in ONE database transaction, so either the whole checkout succeeds
 * (stock reserved, orders created, cart emptied) or nothing changes at all.
 */
@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderNumberGenerator: OrderNumberGenerator,
    private readonly stockAlertService: StockAlertService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Places the orders of a customer's cart.
   *
   * 1. Load the cart and refuse unavailable products.
   * 2. Reserve the stock of each line, in `productId` order (prevents deadlocks).
   * 3. Create one order per seller with price snapshots.
   * 4. Empty the cart.
   * 5. After the commit only: emit `order.placed` and `stock.low` events (emails).
   *
   * @param customerId - Authenticated customer.
   * @param checkoutDto - Shipping address.
   * @returns The checkout reference and the created orders.
   * @throws BadRequestException if the cart is empty.
   * @throws ConflictException if a product is unavailable or out of stock (nothing is saved).
   */
  async checkout(
    customerId: string,
    checkoutDto: CheckoutDto,
  ): Promise<CheckoutResultDto> {
    const { result, stockLowEvents } = await this.prisma.$transaction(
      async (transaction) => {
        const cartLines = await this.loadCartLines(transaction, customerId);
        const sortedLines = [...cartLines].sort((firstLine, secondLine) =>
          firstLine.productId.localeCompare(secondLine.productId),
        );
        for (const cartLine of sortedLines) {
          await this.reserveStock(transaction, cartLine);
        }
        const checkoutReference = randomUUID();
        const createdOrders: CreatedOrderDto[] = [];
        for (const sellerLines of groupBySeller(sortedLines)) {
          createdOrders.push(
            await this.createOrder(
              transaction,
              customerId,
              checkoutReference,
              checkoutDto.shippingAddress,
              sellerLines,
            ),
          );
        }
        const evaluatedEvents: (StockLowEvent | null)[] = [];
        for (const cartLine of sortedLines) {
          evaluatedEvents.push(
            await this.stockAlertService.evaluateStockLevel(
              transaction,
              cartLine.productId,
            ),
          );
        }
        await transaction.cartItem.deleteMany({
          where: { cart: { customerId } },
        });
        return {
          result: { checkoutReference, orders: createdOrders },
          stockLowEvents: evaluatedEvents,
        };
      },
      { timeout: CHECKOUT_TRANSACTION_TIMEOUT_MS },
    );
    for (const createdOrder of result.orders) {
      this.eventEmitter.emit(
        SHOP_EVENTS.orderPlaced,
        new OrderPlacedEvent(createdOrder.id),
      );
    }
    this.stockAlertService.emitStockLowEvents(stockLowEvents);
    return result;
  }

  /**
   * Loads the cart lines and checks that every product can still be bought.
   *
   * @param transaction - Running transaction.
   * @param customerId - Owner of the cart.
   * @returns The cart lines with their products.
   * @throws BadRequestException if the cart is empty.
   * @throws ConflictException if a product was archived or its seller suspended since it was added.
   */
  private async loadCartLines(
    transaction: Prisma.TransactionClient,
    customerId: string,
  ): Promise<CartLine[]> {
    const cart = await transaction.cart.findUnique({
      where: { customerId },
      include: CART_ITEMS_WITH_PRODUCT,
    });
    if (cart === null || cart.items.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }
    const unavailableLine = cart.items.find(
      (cartLine) =>
        cartLine.product.isArchived || cartLine.product.seller.isSuspended,
    );
    if (unavailableLine !== undefined) {
      throw new ConflictException(
        `${unavailableLine.product.name} is no longer available`,
      );
    }
    return cart.items;
  }

  /**
   * Decrements the stock only if enough units remain, in a single SQL statement:
   * `UPDATE ... SET stock = stock - n WHERE id = ? AND stock >= n`.
   * PostgreSQL locks the row during the update, so two customers can never both buy the last unit.
   *
   * @param transaction - Running transaction.
   * @param cartLine - Line whose quantity is reserved.
   * @throws ConflictException if the remaining stock is lower than the requested quantity.
   */
  private async reserveStock(
    transaction: Prisma.TransactionClient,
    cartLine: CartLine,
  ): Promise<void> {
    const updateResult = await transaction.product.updateMany({
      where: {
        id: cartLine.productId,
        stockQuantity: { gte: cartLine.quantity },
      },
      data: {
        stockQuantity: { decrement: cartLine.quantity },
        soldCount: { increment: cartLine.quantity },
      },
    });
    if (updateResult.count === 0) {
      throw new ConflictException(
        `Not enough stock for ${cartLine.product.name}`,
      );
    }
  }

  /**
   * Creates one order for one seller, with its items (price and name snapshots)
   * and the first entry of its status history.
   *
   * @param transaction - Running transaction.
   * @param customerId - Buyer.
   * @param checkoutReference - Shared by every order of this checkout.
   * @param shippingAddress - Address copied into the order.
   * @param sellerLines - Cart lines of a single seller.
   * @returns Short description of the created order.
   */
  private async createOrder(
    transaction: Prisma.TransactionClient,
    customerId: string,
    checkoutReference: string,
    shippingAddress: ShippingAddressDto,
    sellerLines: CartLine[],
  ): Promise<CreatedOrderDto> {
    const orderItems = sellerLines.map((cartLine) => ({
      productId: cartLine.productId,
      productNameSnapshot: cartLine.product.name,
      unitPriceInCents: cartLine.product.priceInCents,
      quantity: cartLine.quantity,
      subtotalInCents: cartLine.product.priceInCents * cartLine.quantity,
    }));
    const totalInCents = orderItems.reduce(
      (runningTotal, orderItem) => runningTotal + orderItem.subtotalInCents,
      0,
    );
    const order = await transaction.order.create({
      data: {
        orderNumber: await this.orderNumberGenerator.next(transaction),
        status: OrderStatus.PENDING,
        totalInCents,
        shippingRecipientName: shippingAddress.recipientName,
        shippingStreet: shippingAddress.street,
        shippingCity: shippingAddress.city,
        shippingPostalCode: shippingAddress.postalCode,
        shippingPhone: shippingAddress.phone,
        checkoutReference,
        customerId,
        sellerId: sellerLines[0].product.sellerId,
        items: { create: orderItems },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: OrderStatus.PENDING,
            changedById: customerId,
          },
        },
      },
    });
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      sellerStoreName: sellerLines[0].product.seller.storeName,
      totalInCents,
    };
  }
}

/**
 * Splits the cart lines into one group per seller (one future order per group).
 *
 * @param cartLines - All the cart lines.
 * @returns The groups, in the order sellers first appear.
 */
function groupBySeller(cartLines: CartLine[]): CartLine[][] {
  const linesBySeller = new Map<string, CartLine[]>();
  for (const cartLine of cartLines) {
    const sellerId = cartLine.product.sellerId;
    linesBySeller.set(sellerId, [
      ...(linesBySeller.get(sellerId) ?? []),
      cartLine,
    ]);
  }
  return [...linesBySeller.values()];
}
