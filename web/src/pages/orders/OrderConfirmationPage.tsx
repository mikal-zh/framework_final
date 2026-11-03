import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { fetchMyOrders } from '../../api/orders.api';
import { queryKeys } from '../../api/query-keys';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { Card } from '../../components/ui/Layout';
import { formatPrice } from '../../lib/format';

export function OrderConfirmationPage() {
  const { checkoutReference = '' } = useParams();
  const filters = { checkoutReference };
  const ordersQuery = useQuery({
    queryKey: queryKeys.myOrders(filters),
    queryFn: () => fetchMyOrders(filters),
  });

  if (ordersQuery.isPending) {
    return <Spinner />;
  }
  if (ordersQuery.isError) {
    return <ErrorState error={ordersQuery.error} onRetry={() => ordersQuery.refetch()} />;
  }

  const orders = ordersQuery.data.data;
  const grandTotal = orders.reduce((runningTotal, order) => runningTotal + order.totalInCents, 0);

  return (
    <div className="mx-auto max-w-2xl">
      <Card className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">
          ✓
        </span>
        <h1 className="text-2xl font-semibold">Thank you for your order!</h1>
        <p className="text-slate-500">
          A confirmation email has been sent. Your order number
          {orders.length > 1 ? 's are' : ' is'}:
        </p>
        <ul className="flex w-full flex-col gap-2">
          {orders.map((order) => (
            <li
              key={order.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3"
            >
              <div className="text-left">
                <Link
                  to={`/orders/${order.id}`}
                  className="font-mono text-sm font-semibold text-brand-700 hover:underline"
                >
                  {order.orderNumber}
                </Link>
                <p className="text-xs text-slate-500">{order.seller.storeName}</p>
              </div>
              <span className="font-medium">{formatPrice(order.totalInCents)}</span>
            </li>
          ))}
        </ul>
        <p className="font-semibold">Total: {formatPrice(grandTotal)}</p>
        <div className="flex gap-4 text-sm">
          <Link to="/orders" className="font-medium text-brand-600 hover:underline">
            View my orders
          </Link>
          <Link to="/" className="font-medium text-brand-600 hover:underline">
            Continue shopping
          </Link>
        </div>
      </Card>
    </div>
  );
}
