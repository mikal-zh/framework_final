import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { queryKeys } from '../../api/query-keys';
import { fetchInventory, markOutOfStock, updateStock } from '../../api/seller-products.api';
import type { Product } from '../../api/types';
import { StockBadge } from '../../components/products/StockBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/FormField';
import { PageHeader } from '../../components/ui/Layout';
import { Pagination } from '../../components/ui/Pagination';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getApiErrorMessage } from '../../lib/api-error';

const INVENTORY_PAGE_SIZE = 15;

export function InventoryPage() {
  const [isLowStockOnly, setIsLowStockOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchInput);
  const filters = {
    lowStockOnly: isLowStockOnly || undefined,
    search: search || undefined,
    page,
    limit: INVENTORY_PAGE_SIZE,
  };

  const inventoryQuery = useQuery({
    queryKey: queryKeys.inventory(filters),
    queryFn: () => fetchInventory(filters),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Products below 10 units are flagged and trigger an email alert."
      />
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="max-w-sm flex-1">
          <TextField
            label="Search by name or SKU"
            name="search"
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={isLowStockOnly}
            onChange={(event) => {
              setIsLowStockOnly(event.target.checked);
              setPage(1);
            }}
            className="size-4 rounded border-slate-300"
          />
          Low stock only
        </label>
      </div>

      {inventoryQuery.isPending && <SkeletonRows />}
      {inventoryQuery.isError && (
        <ErrorState error={inventoryQuery.error} onRetry={() => inventoryQuery.refetch()} />
      )}
      {inventoryQuery.data?.data.length === 0 && (
        <EmptyState
          title={isLowStockOnly ? 'No low stock product' : 'No product found'}
          description={isLowStockOnly ? 'Every product is well stocked.' : undefined}
        />
      )}
      {inventoryQuery.data && inventoryQuery.data.data.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventoryQuery.data.data.map((product) => (
                  <InventoryRow key={product.id} product={product} />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={inventoryQuery.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}

function InventoryRow({ product }: { product: Product }) {
  const queryClient = useQueryClient();
  const [stockInput, setStockInput] = useState(String(product.stockQuantity));
  const onSuccess = (updatedProduct: Product) => {
    setStockInput(String(updatedProduct.stockQuantity));
    toast.success(`${updatedProduct.name}: stock set to ${updatedProduct.stockQuantity}`);
    void queryClient.invalidateQueries({ queryKey: queryKeys.allInventory });
    void queryClient.invalidateQueries({ queryKey: queryKeys.allProducts });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  };
  const onError = (error: unknown) => toast.error(getApiErrorMessage(error));

  const updateStockMutation = useMutation({
    mutationFn: (stockQuantity: number) => updateStock(product.id, stockQuantity),
    onSuccess,
    onError,
  });
  const outOfStockMutation = useMutation({
    mutationFn: () => markOutOfStock(product.id),
    onSuccess,
    onError,
  });

  const newStock = Number(stockInput);
  const isStockInputValid = stockInput !== '' && Number.isInteger(newStock) && newStock >= 0;
  const hasChanged = newStock !== product.stockQuantity;

  return (
    <tr className={product.isLowStock ? 'bg-amber-50/50' : undefined}>
      <td className="px-4 py-3 font-medium">{product.name}</td>
      <td className="px-4 py-3 font-mono text-xs">{product.sku}</td>
      <td className="px-4 py-3">
        <StockBadge product={product} />
      </td>
      <td className="px-4 py-3">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            updateStockMutation.mutate(newStock);
          }}
        >
          <label className="sr-only" htmlFor={`stock-${product.id}`}>
            Stock of {product.name}
          </label>
          <input
            id={`stock-${product.id}`}
            type="number"
            min={0}
            value={stockInput}
            onChange={(event) => setStockInput(event.target.value)}
            className="w-24 rounded-lg border border-slate-300 px-2 py-1"
          />
          <Button
            type="submit"
            variant="secondary"
            className="px-3 py-1"
            disabled={!isStockInputValid || !hasChanged}
            isLoading={updateStockMutation.isPending}
          >
            Save
          </Button>
        </form>
      </td>
      <td className="px-4 py-3 text-right">
        <Button
          variant="ghost"
          className="text-red-600"
          disabled={product.stockQuantity === 0}
          isLoading={outOfStockMutation.isPending}
          onClick={() => outOfStockMutation.mutate()}
        >
          Mark out of stock
        </Button>
      </td>
    </tr>
  );
}
