import { Module } from '@nestjs/common';
import { ImageStorageService } from './images/image-storage.service';
import { ProductPresenter } from './product-presenter.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { StockAlertService } from './stock-alert.service';

@Module({
  controllers: [ProductsController],
  providers: [
    ProductsService,
    ProductPresenter,
    StockAlertService,
    ImageStorageService,
  ],
  exports: [ProductsService, ProductPresenter, StockAlertService],
})
export class ProductsModule {}
