import { Module } from '@nestjs/common';
import { ImageStorageService } from './images/image-storage.service';
import { ProductImagesController } from './images/product-images.controller';
import { ProductImagesService } from './images/product-images.service';
import { InventoryController } from './inventory/inventory.controller';
import { InventoryService } from './inventory/inventory.service';
import { ProductPresenter } from './product-presenter.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { StockAlertService } from './stock-alert.service';

/**
 * Products: catalogue, seller management, images, inventory and low stock alerts.
 */
@Module({
  controllers: [
    ProductsController,
    ProductImagesController,
    InventoryController,
  ],
  providers: [
    ProductsService,
    ProductPresenter,
    StockAlertService,
    ImageStorageService,
    ProductImagesService,
    InventoryService,
  ],
  exports: [ProductsService, ProductPresenter, StockAlertService],
})
export class ProductsModule {}
