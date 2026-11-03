import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchSellerOrders } from '../../api/orders.api';
import { queryKeys } from '../../api/query-keys';
import { OrderFiltersBar, type OrderFiltersValue } from '../../components/orders/OrderFiltersBar';
import { OrdersTable } from '../../components/orders/OrdersTable';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';
import { Pagination } from '../../components/ui/Pagination';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';

const ORDERS_PAGE_SIZE = 10;

export function SellerOrdersPage() {
  const [filtersValue, setFiltersValue] = useState<OrderFiltersValue>({});
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(filtersValue.search);
  const filters = {
    ...filtersValue,
    search: debouncedSearch,
    page,
    limit: ORDERS_PAGE_SIZE,
  };

  const ordersQuery = useQuery({
    queryKey: queryKeys.sellerOrders(filters),
    queryFn: () => fetchSellerOrders(filters),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Received orders"
        description="Orders placed on your products. Open one to update its status."
      />
      <OrderFiltersBar
        showSearch
        value={filtersValue}
        onChange={(newFilters) => {
          setFiltersValue(newFilters);
          setPage(1);
        }}
      />
      {ordersQuery.isPending && <SkeletonRows />}
      {ordersQuery.isError && (
        <ErrorState error={ordersQuery.error} onRetry={() => ordersQuery.refetch()} />
      )}
      {ordersQuery.data?.data.length === 0 && <EmptyState title="No orders found" />}
      {ordersQuery.data && ordersQuery.data.data.length > 0 && (
        <>
          <OrdersTable
            orders={ordersQuery.data.data}
            counterpart="customer"
            detailPath={(order) => `/seller/orders/${order.id}`}
          />
          <Pagination meta={ordersQuery.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
