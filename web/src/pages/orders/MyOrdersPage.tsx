import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchMyOrders } from '../../api/orders.api';
import { queryKeys } from '../../api/query-keys';
import { OrderFiltersBar, type OrderFiltersValue } from '../../components/orders/OrderFiltersBar';
import { OrdersTable } from '../../components/orders/OrdersTable';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';
import { Pagination } from '../../components/ui/Pagination';

const ORDERS_PAGE_SIZE = 10;

export function MyOrdersPage() {
  const [filtersValue, setFiltersValue] = useState<OrderFiltersValue>({});
  const [page, setPage] = useState(1);
  const filters = { ...filtersValue, page, limit: ORDERS_PAGE_SIZE };

  const ordersQuery = useQuery({
    queryKey: queryKeys.myOrders(filters),
    queryFn: () => fetchMyOrders(filters),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="My orders" description="Your order history and its delivery status." />
      <OrderFiltersBar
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
      {ordersQuery.data?.data.length === 0 && (
        <EmptyState title="No orders found" description="Try other filters, or place an order." />
      )}
      {ordersQuery.data && ordersQuery.data.data.length > 0 && (
        <>
          <OrdersTable
            orders={ordersQuery.data.data}
            counterpart="seller"
            detailPath={(order) => `/orders/${order.id}`}
          />
          <Pagination meta={ordersQuery.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
