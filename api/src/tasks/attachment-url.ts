import { Attachment } from '@prisma/client';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

/** Adds the public URL of the file to an attachment. */
export function withUrl(attachment: Attachment) {
  return { ...attachment, url: `/uploads/${attachment.storedName}` };
}

/** Deletes an uploaded file from the disk, ignoring files that are already gone. */
export function deleteStoredFile(storedName: string) {
  const uploadDir = process.env.UPLOAD_DIR ?? 'uploads';
  return rm(join(uploadDir, storedName), { force: true });
}
