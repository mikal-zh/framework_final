import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { fetchProducts, type ProductFilters, type ProductSortField } from '../../api/catalog.api';
import { queryKeys } from '../../api/query-keys';
import { ProductCard } from '../../components/products/ProductCard';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonGrid } from '../../components/ui/Feedback';
import { SelectField, TextField } from '../../components/ui/FormField';
import { PageHeader } from '../../components/ui/Layout';
import { Pagination } from '../../components/ui/Pagination';
import { useCategories } from '../../hooks/useCategories';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { centsToUnits, unitsToCents } from '../../lib/format';

const CATALOG_PAGE_SIZE = 12;

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'price:asc', label: 'Price: low to high' },
  { value: 'price:desc', label: 'Price: high to low' },
  { value: 'soldCount:desc', label: 'Most popular' },
];

/**
 * Reads the catalogue filters from the URL so a filtered page can be shared or bookmarked.
 */
function readFiltersFromUrl(searchParams: URLSearchParams): ProductFilters {
  const [sortBy, sortOrder] = (searchParams.get('sort') ?? 'createdAt:desc').split(':');
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');
  const inStock = searchParams.get('inStock');
  return {
    search: searchParams.get('search') ?? undefined,
    categoryId: searchParams.get('categoryId') ?? undefined,
    minPrice: minPrice ? unitsToCents(Number(minPrice)) : undefined,
    maxPrice: maxPrice ? unitsToCents(Number(maxPrice)) : undefined,
    inStock: inStock === null ? undefined : inStock === 'true',
    sortBy: sortBy as ProductSortField,
    sortOrder: sortOrder as 'asc' | 'desc',
    page: Number(searchParams.get('page') ?? 1),
    limit: CATALOG_PAGE_SIZE,
  };
}

/**
 * Returns a copy of the URL parameters with one filter changed.
 * Any filter change sends the user back to page 1, except a page change itself.
 */
function withParam(
  currentParams: URLSearchParams,
  name: string,
  value: string | undefined,
): URLSearchParams {
  if ((currentParams.get(name) ?? '') === (value ?? '')) {
    return currentParams;
  }
  const nextParams = new URLSearchParams(currentParams);
  if (value === undefined || value === '') {
    nextParams.delete(name);
  } else {
    nextParams.set(name, value);
  }
  if (name !== 'page') {
    nextParams.delete('page');
  }
  return nextParams;
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFiltersFromUrl(searchParams);
  const [searchInput, setSearchInput] = useState(filters.search ?? '');
  const debouncedSearch = useDebouncedValue(searchInput);
  const { data: categories } = useCategories();

  const productsQuery = useQuery({
    queryKey: queryKeys.products(filters),
    queryFn: () => fetchProducts(filters),
    placeholderData: keepPreviousData,
  });

  const updateParam = (name: string, value: string | undefined) => {
    setSearchParams((currentParams) => withParam(currentParams, name, value));
  };

  useEffect(() => {
    setSearchParams((currentParams) => withParam(currentParams, 'search', debouncedSearch.trim()), {
      replace: true,
    });
  }, [debouncedSearch, setSearchParams]);

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  return (
    <>
      <PageHeader title="Catalogue" description="Browse products from every ShopDesk store." />

      <section
        aria-label="Filters"
        className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="sm:col-span-2">
          <TextField
            label="Search"
            name="search"
            type="search"
            placeholder="Name or description…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <SelectField
          label="Category"
          name="categoryId"
          value={filters.categoryId ?? ''}
          onChange={(event) => updateParam('categoryId', event.target.value)}
        >
          <option value="">All categories</option>
          {categories?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label="Min $"
            name="minPrice"
            type="number"
            min={0}
            value={filters.minPrice === undefined ? '' : centsToUnits(filters.minPrice)}
            onChange={(event) => updateParam('minPrice', event.target.value)}
          />
          <TextField
            label="Max $"
            name="maxPrice"
            type="number"
            min={0}
            value={filters.maxPrice === undefined ? '' : centsToUnits(filters.maxPrice)}
            onChange={(event) => updateParam('maxPrice', event.target.value)}
          />
        </div>
        <SelectField
          label="Availability"
          name="inStock"
          value={filters.inStock === undefined ? '' : String(filters.inStock)}
          onChange={(event) => updateParam('inStock', event.target.value)}
        >
          <option value="">All</option>
          <option value="true">In stock</option>
          <option value="false">Out of stock</option>
        </SelectField>
        <SelectField
          label="Sort by"
          name="sort"
          value={`${filters.sortBy}:${filters.sortOrder}`}
          onChange={(event) => updateParam('sort', event.target.value)}
        >
          {SORT_OPTIONS.map((sortOption) => (
            <option key={sortOption.value} value={sortOption.value}>
              {sortOption.label}
            </option>
          ))}
        </SelectField>
      </section>

      {productsQuery.isPending && <SkeletonGrid />}
      {productsQuery.isError && (
        <ErrorState error={productsQuery.error} onRetry={() => productsQuery.refetch()} />
      )}
      {productsQuery.data && productsQuery.data.data.length === 0 && (
        <EmptyState
          title="No products match these filters"
          description="Try another search or remove some filters."
          action={
            <Button variant="secondary" onClick={resetFilters}>
              Reset filters
            </Button>
          }
        />
      )}
      {productsQuery.data && productsQuery.data.data.length > 0 && (
        <>
          <div
            className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
              productsQuery.isPlaceholderData ? 'opacity-60' : ''
            }`}
          >
            {productsQuery.data.data.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          <Pagination
            meta={productsQuery.data.meta}
            onPageChange={(page) => updateParam('page', String(page))}
          />
        </>
      )}
    </>
  );
}
