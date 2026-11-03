import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';

const PRISMA_ERROR_TO_HTTP_EXCEPTION: Record<string, () => HttpException> = {
  P2025: () => new NotFoundException('Resource not found'),
  P2002: () => new ConflictException('Resource already exists'),
  P2003: () => new BadRequestException('Referenced resource does not exist'),
};

/**
 * Translates the most common Prisma errors into meaningful HTTP responses
 * instead of a generic 500. Unknown Prisma errors are handled by Nest's default filter.
 *
 * - P2025 (record not found) → 404
 * - P2002 (unique constraint violated) → 409
 * - P2003 (foreign key constraint violated) → 400
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  /**
   * Converts the Prisma error when it is known, otherwise delegates to the default filter.
   *
   * @param prismaError - The error thrown by the Prisma client.
   * @param host - Gives access to the current HTTP request and response.
   */
  catch(
    prismaError: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    const buildHttpException = PRISMA_ERROR_TO_HTTP_EXCEPTION[prismaError.code];
    if (buildHttpException === undefined) {
      super.catch(prismaError, host);
      return;
    }
    super.catch(buildHttpException(), host);
  }
}
