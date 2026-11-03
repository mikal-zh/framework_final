import { Module } from '@nestjs/common';
import { ImageStorageService } from './images/image-storage.service';
import { ProductImagesController } from './images/product-images.controller';
import { ProductImagesService } from './images/product-images.service';
import { ProductPresenter } from './product-presenter.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { StockAlertService } from './stock-alert.service';

@Module({
  controllers: [ProductsController, ProductImagesController],
  providers: [
    ProductsService,
    ProductPresenter,
    StockAlertService,
    ImageStorageService,
    ProductImagesService,
  ],
  exports: [ProductsService, ProductPresenter, StockAlertService],
})
export class ProductsModule {}
