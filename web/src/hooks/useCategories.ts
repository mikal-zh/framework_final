import { useQuery } from '@tanstack/react-query';
import { fetchCategories } from '../api/catalog.api';
import { queryKeys } from '../api/query-keys';

const CATEGORIES_STALE_TIME_MS = 5 * 60_000;

/**
 * Loads the category list, cached for a few minutes because it rarely changes.
 */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: fetchCategories,
    staleTime: CATEGORIES_STALE_TIME_MS,
  });
}
