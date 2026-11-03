import { useEffect, useState } from 'react';

const DEFAULT_DELAY_MS = 350;

/**
 * Returns `value` only after it stopped changing for `delayInMs`.
 * Used by search boxes so the API is not called on every keystroke.
 */
export function useDebouncedValue<Value>(value: Value, delayInMs = DEFAULT_DELAY_MS): Value {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedValue(value), delayInMs);
    return () => window.clearTimeout(timeoutId);
  }, [value, delayInMs]);
  return debouncedValue;
}
