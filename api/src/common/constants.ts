/**
 * Business constants shared across modules.
 * Keeping them in one place avoids magic numbers scattered in the code.
 */

export const LOW_STOCK_THRESHOLD = 10;

export const MAX_IMAGES_PER_PRODUCT = 5;
export const BYTES_PER_MEGABYTE = 1024 * 1024;
export const MAX_IMAGE_SIZE_BYTES = 2 * BYTES_PER_MEGABYTE;
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export const PRODUCT_IMAGES_SUBDIRECTORY = 'products';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 100;

export const REFRESH_TOKEN_COOKIE_NAME = 'refresh_token';
export const REFRESH_TOKEN_COOKIE_PATH = '/api/auth';

export const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
