export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

/** Wraps one page of results with the pagination metadata. */
export function toPage<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): Page<T> {
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
