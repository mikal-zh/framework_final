import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { diskStorage } from 'multer';
import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE_BYTES } from '../constants';

export const uploadOptions: MulterOptions = {
  storage: diskStorage({
    destination: (request, file, callback) =>
      callback(null, process.env.UPLOAD_DIR ?? 'uploads'),
    filename: (request, file, callback) =>
      callback(null, randomUUID() + extname(file.originalname)),
  }),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (request, file, callback) => {
    if (!ALLOWED_FILE_TYPES.includes(file.mimetype)) {
      return callback(
        new BadRequestException('Only JPEG, PNG and PDF files are allowed'),
        false,
      );
    }
    callback(null, true);
  },
};
