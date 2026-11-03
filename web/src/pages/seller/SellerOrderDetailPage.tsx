import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { fetchSellerOrder, updateSellerOrderStatus } from '../../api/orders.api';
import { queryKeys } from '../../api/query-keys';
import type { OrderStatus } from '../../api/types';
import { OrderItemsTable, ShippingAddressBlock } from '../../components/orders/OrderItemsTable';
import { OrderStatusBadge } from '../../components/orders/OrderStatusBadge';
import { OrderTimeline } from '../../components/orders/OrderTimeline';
import { Button } from '../../components/ui/Button';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { Card, PageHeader } from '../../components/ui/Layout';
import { getApiErrorMessage } from '../../lib/api-error';
import { formatDateTime, humanizeEnum } from '../../lib/format';
import { SELLER_ACTION_LABELS, SELLER_TRANSITIONS } from '../../lib/order-status';

export function SellerOrderDetailPage() {
  const { orderId = '' } = useParams();
  const queryClient = useQueryClient();
  const orderQuery = useQuery({
    queryKey: queryKeys.sellerOrder(orderId),
    queryFn: () => fetchSellerOrder(orderId),
  });

  const statusMutation = useMutation({
    mutationFn: (status: OrderStatus) => updateSellerOrderStatus(orderId, status),
    onSuccess: (updatedOrder) => {
      queryClient.setQueryData(queryKeys.sellerOrder(orderId), updatedOrder);
      void queryClient.invalidateQueries({ queryKey: queryKeys.allSellerOrders });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.allInventory });
      toast.success(`Order is now ${humanizeEnum(updatedOrder.status).toLowerCase()}`);
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (orderQuery.isPending) {
    return <Spinner />;
  }
  if (orderQuery.isError) {
    return <ErrorState error={orderQuery.error} onRetry={() => orderQuery.refetch()} />;
  }

  const order = orderQuery.data;
  const nextStatuses = SELLER_TRANSITIONS[order.status];
  const handleStatusChange = (status: OrderStatus) => {
    const isCancellation = status === 'CANCELLED';
    if (!isCancellation || window.confirm('Cancel this order? The stock will be restored.')) {
      statusMutation.mutate(status);
    }
  };

  return (
    <>
      <PageHeader
        title={`Order ${order.orderNumber}`}
        description={`Placed on ${formatDateTime(order.createdAt)} (UTC)`}
        actions={
          <Link to="/seller/orders" className="text-sm text-brand-600 hover:underline">
            ← All orders
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500">Status</span>
              <OrderStatusBadge status={order.status} />
            </div>
            <div className="flex flex-wrap gap-2">
              {nextStatuses.length === 0 && (
                <span className="text-sm text-slate-500">This order is closed.</span>
              )}
              {nextStatuses.map((nextStatus) => (
                <Button
                  key={nextStatus}
                  variant={nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
                  disabled={statusMutation.isPending}
                  onClick={() => handleStatusChange(nextStatus)}
                >
                  {SELLER_ACTION_LABELS[nextStatus]}
                </Button>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="mb-4 font-semibold">Items</h2>
            <OrderItemsTable order={order} />
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-3 font-semibold">Customer</h2>
            <p className="font-medium">{order.customer.fullName}</p>
            <a
              href={`mailto:${order.customer.email}`}
              className="text-sm text-brand-600 hover:underline"
            >
              {order.customer.email}
            </a>
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Ship to</h2>
            <ShippingAddressBlock order={order} />
          </Card>
          <Card>
            <h2 className="mb-4 font-semibold">Status history</h2>
            <OrderTimeline statusHistory={order.statusHistory} />
          </Card>
        </div>
      </div>
    </>
  );
}
