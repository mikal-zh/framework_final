import { Transform } from 'class-transformer';

/**
 * Removes leading and trailing spaces from a string field before validation.
 * Non-string values are left untouched so the validators can reject them.
 */
export const Trim = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/**
 * Trims and lower-cases an email so `John@Mail.com ` and `john@mail.com` are the same account.
 */
export const NormalizeEmail = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

/**
 * Converts a query-string boolean (`"true"` / `"false"`) into a real boolean.
 * `@Type(() => Boolean)` cannot be used: it turns the non-empty string `"false"` into `true`.
 */
export const ToBoolean = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true) {
      return true;
    }
    if (value === 'false' || value === false) {
      return false;
    }
    return value;
  });
