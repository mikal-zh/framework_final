import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { PRODUCT_IMAGES_SUBDIRECTORY } from '../../common/constants';
import { EnvironmentVariables } from '../../config/environment.validation';

/**
 * Reads and writes product image files in the local upload directory (`UPLOAD_DIR/products`).
 * Kept separate from the database logic so the storage could later move to S3 without touching the services.
 */
@Injectable()
export class ImageStorageService {
  private readonly logger = new Logger(ImageStorageService.name);

  constructor(
    private readonly configService: ConfigService<EnvironmentVariables, true>,
  ) {}

  /**
   * Writes an image buffer to disk, creating the directory if needed.
   *
   * @param storedFilename - Generated file name (UUID + extension).
   * @param fileContent - Image bytes received by Multer.
   */
  async save(storedFilename: string, fileContent: Buffer): Promise<void> {
    const directory = this.getProductImagesDirectory();
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, storedFilename), fileContent);
  }

  /**
   * Deletes image files. Missing files are ignored and other errors are only logged:
   * a leftover file must never make a user action fail.
   *
   * @param storedFilenames - Files to delete.
   */
  async remove(storedFilenames: string[]): Promise<void> {
    const directory = this.getProductImagesDirectory();
    await Promise.all(
      storedFilenames.map((storedFilename) =>
        rm(join(directory, storedFilename), { force: true }).catch(
          (error: unknown) =>
            this.logger.warn(
              `Could not delete ${storedFilename}: ${String(error)}`,
            ),
        ),
      ),
    );
  }

  /**
   * Returns the absolute path of the directory holding product images.
   *
   * @returns `<UPLOAD_DIR>/products` as an absolute path.
   */
  getProductImagesDirectory(): string {
    return resolve(
      this.configService.get('UPLOAD_DIR', { infer: true }),
      PRODUCT_IMAGES_SUBDIRECTORY,
    );
  }
}
