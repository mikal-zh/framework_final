import { isAxiosError } from 'axios';

const FALLBACK_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Turns any error thrown by an API call into a sentence that can be shown to the user.
 * NestJS validation errors return `message` as an array; other errors return a string.
 */
export function getApiErrorMessage(error: unknown): string {
  if (!isAxiosError<{ message?: string | string[] }>(error)) {
    return FALLBACK_ERROR_MESSAGE;
  }
  const message = error.response?.data?.message;
  if (Array.isArray(message)) {
    return message.join(', ');
  }
  if (typeof message === 'string' && message.length > 0) {
    return message;
  }
  if (error.response === undefined) {
    return 'Cannot reach the server. Is the API running?';
  }
  return FALLBACK_ERROR_MESSAGE;
}

/**
 * Returns the HTTP status of an API error, or `undefined` for network or unknown errors.
 */
export function getApiErrorStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined;
}
