import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { ALLOWED_IMAGE_MIME_TYPES } from '../../common/constants';

type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

const WEBP_FORMAT_OFFSET = 8;
const RIFF_TAG_LENGTH = 4;

/**
 * File signatures ("magic bytes"): the first bytes that every real file of a format starts with.
 * Checking them catches a text file renamed to `.png`, which the MIME type alone would accept,
 * because the browser derives the MIME type from the file extension.
 */
const SIGNATURE_CHECKS: Record<
  AllowedImageMimeType,
  (content: Buffer) => boolean
> = {
  'image/jpeg': (content) => startsWithBytes(content, [0xff, 0xd8, 0xff]),
  'image/png': (content) => startsWithBytes(content, [0x89, 0x50, 0x4e, 0x47]),
  'image/webp': (content) =>
    content.subarray(0, RIFF_TAG_LENGTH).toString('ascii') === 'RIFF' &&
    content
      .subarray(WEBP_FORMAT_OFFSET, WEBP_FORMAT_OFFSET + RIFF_TAG_LENGTH)
      .toString('ascii') === 'WEBP',
};

export const MIME_TYPE_TO_EXTENSION: Record<AllowedImageMimeType, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Validates uploaded product images before anything is written to disk:
 * at least one file, an allowed MIME type, and content whose signature matches that type.
 * The size limit is enforced earlier by Multer (413).
 */
@Injectable()
export class ImageFileValidationPipe implements PipeTransform<
  Express.Multer.File[] | undefined,
  Express.Multer.File[]
> {
  /**
   * Checks every uploaded file.
   *
   * @param files - Files parsed by Multer (kept in memory).
   * @returns The same files when they are all valid images.
   * @throws BadRequestException when no file is sent or a file is not a real JPEG, PNG or WEBP image.
   */
  transform(files: Express.Multer.File[] | undefined): Express.Multer.File[] {
    if (files === undefined || files.length === 0) {
      throw new BadRequestException('At least one image is required');
    }
    for (const file of files) {
      assertIsAllowedImage(file);
    }
    return files;
  }
}

/**
 * Throws when a single file is not an allowed image.
 *
 * @param file - File to check.
 * @throws BadRequestException with the name of the faulty file.
 */
function assertIsAllowedImage(file: Express.Multer.File): void {
  if (!isAllowedMimeType(file.mimetype)) {
    throw new BadRequestException(
      `${file.originalname}: only JPEG, PNG and WEBP images are allowed`,
    );
  }
  if (!SIGNATURE_CHECKS[file.mimetype](file.buffer)) {
    throw new BadRequestException(
      `${file.originalname}: file content does not match its image type`,
    );
  }
}

/**
 * Narrows a MIME type string to one of the allowed image types.
 *
 * @param mimeType - MIME type announced by the client.
 * @returns Whether it is an allowed image type.
 */
export function isAllowedMimeType(
  mimeType: string,
): mimeType is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
}

/**
 * Checks whether a buffer starts with the given bytes.
 *
 * @param content - File content.
 * @param expectedBytes - Signature to look for.
 * @returns Whether the signature matches.
 */
function startsWithBytes(content: Buffer, expectedBytes: number[]): boolean {
  return expectedBytes.every(
    (expectedByte, index) => content[index] === expectedByte,
  );
}
