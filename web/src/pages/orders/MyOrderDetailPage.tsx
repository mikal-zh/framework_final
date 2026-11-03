import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { cancelMyOrder, fetchMyOrder } from '../../api/orders.api';
import { queryKeys } from '../../api/query-keys';
import { OrderItemsTable, ShippingAddressBlock } from '../../components/orders/OrderItemsTable';
import { OrderStatusBadge } from '../../components/orders/OrderStatusBadge';
import { OrderTimeline } from '../../components/orders/OrderTimeline';
import { Button } from '../../components/ui/Button';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { Card, PageHeader } from '../../components/ui/Layout';
import { getApiErrorMessage } from '../../lib/api-error';
import { formatDateTime } from '../../lib/format';
import { canCustomerCancel } from '../../lib/order-status';

export function MyOrderDetailPage() {
  const { orderId = '' } = useParams();
  const queryClient = useQueryClient();
  const orderQuery = useQuery({
    queryKey: queryKeys.myOrder(orderId),
    queryFn: () => fetchMyOrder(orderId),
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelMyOrder(orderId),
    onSuccess: (cancelledOrder) => {
      queryClient.setQueryData(queryKeys.myOrder(orderId), cancelledOrder);
      void queryClient.invalidateQueries({ queryKey: queryKeys.allMyOrders });
      toast.success('Order cancelled');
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
  const handleCancel = () => {
    if (window.confirm(`Cancel order ${order.orderNumber}?`)) {
      cancelMutation.mutate();
    }
  };

  return (
    <>
      <PageHeader
        title={`Order ${order.orderNumber}`}
        description={`Placed on ${formatDateTime(order.createdAt)} (UTC) · ${order.seller.storeName}`}
        actions={
          <>
            <Link to="/orders" className="self-center text-sm text-brand-600 hover:underline">
              ← All orders
            </Link>
            {canCustomerCancel(order.status) && (
              <Button variant="danger" onClick={handleCancel} isLoading={cancelMutation.isPending}>
                Cancel order
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Items</h2>
            <OrderStatusBadge status={order.status} />
          </div>
          <OrderItemsTable order={order} />
        </Card>
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-3 font-semibold">Shipping address</h2>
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
