import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { CheckoutService } from './checkout.service';
import { OrderNumberGenerator } from './order-number.generator';
import { OrderStatusService } from './order-status.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { SellerOrdersController } from './seller-orders.controller';

/**
 * Checkout, customer orders and seller order management.
 */
@Module({
  imports: [ProductsModule],
  controllers: [OrdersController, SellerOrdersController],
  providers: [
    CheckoutService,
    OrdersService,
    OrderStatusService,
    OrderNumberGenerator,
  ],
})
export class OrdersModule {}
