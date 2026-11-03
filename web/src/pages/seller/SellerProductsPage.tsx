import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { fetchProducts } from '../../api/catalog.api';
import { queryKeys } from '../../api/query-keys';
import { deleteProduct } from '../../api/seller-products.api';
import type { Product } from '../../api/types';
import { ProductImageView } from '../../components/products/ProductImageView';
import { StockBadge } from '../../components/products/StockBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/FormField';
import { PageHeader } from '../../components/ui/Layout';
import { Pagination } from '../../components/ui/Pagination';
import { useAuth } from '../../hooks/useAuth';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getApiErrorMessage } from '../../lib/api-error';
import { formatPrice } from '../../lib/format';

const SELLER_PRODUCTS_PAGE_SIZE = 10;

export function SellerProductsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchInput);
  const filters = {
    sellerId: user?.id,
    search: search || undefined,
    page,
    limit: SELLER_PRODUCTS_PAGE_SIZE,
  };

  const productsQuery = useQuery({
    queryKey: queryKeys.products(filters),
    queryFn: () => fetchProducts(filters),
    placeholderData: keepPreviousData,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: (outcome) => {
      toast.success(
        outcome === 'archived'
          ? 'Product archived: it was already ordered, so it stays in order history.'
          : 'Product deleted.',
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.allProducts });
      void queryClient.invalidateQueries({ queryKey: queryKeys.allInventory });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handleDelete = (product: Product) => {
    if (window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      deleteMutation.mutate(product.id);
    }
  };

  return (
    <>
      <PageHeader
        title="My products"
        description="Create and edit the products of your store."
        actions={
          <Link
            to="/seller/products/new"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            New product
          </Link>
        }
      />
      <div className="mb-4 max-w-sm">
        <TextField
          label="Search my products"
          name="search"
          type="search"
          value={searchInput}
          onChange={(event) => {
            setSearchInput(event.target.value);
            setPage(1);
          }}
        />
      </div>

      {productsQuery.isPending && <SkeletonRows />}
      {productsQuery.isError && (
        <ErrorState error={productsQuery.error} onRetry={() => productsQuery.refetch()} />
      )}
      {productsQuery.data?.data.length === 0 && (
        <EmptyState
          title="No products yet"
          description="Create your first product to start selling."
        />
      )}
      {productsQuery.data && productsQuery.data.data.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Sold</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productsQuery.data.data.map((product) => (
                  <tr key={product.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProductImageView
                          image={product.images[0]}
                          alt={product.name}
                          className="size-10 rounded-md"
                        />
                        <span className="font-medium">{product.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{product.sku}</td>
                    <td className="px-4 py-3">{formatPrice(product.priceInCents)}</td>
                    <td className="px-4 py-3">
                      <StockBadge product={product} />
                    </td>
                    <td className="px-4 py-3">{product.soldCount}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          to={`/seller/products/${product.id}/edit`}
                          className="rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-50"
                        >
                          Edit
                        </Link>
                        <Button
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => handleDelete(product)}
                          disabled={deleteMutation.isPending}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={productsQuery.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
