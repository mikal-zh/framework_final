import { Link } from 'react-router';
import type { OrderSummary } from '../../api/types';
import { formatDateTime, formatPrice } from '../../lib/format';
import { OrderStatusBadge } from './OrderStatusBadge';

interface OrdersTableProps {
  orders: OrderSummary[];
  detailPath: (order: OrderSummary) => string;
  counterpart: 'seller' | 'customer';
}

export function OrdersTable({ orders, detailPath, counterpart }: OrdersTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Order</th>
            <th className="px-4 py-3">Date (UTC)</th>
            <th className="px-4 py-3">{counterpart === 'seller' ? 'Store' : 'Customer'}</th>
            <th className="px-4 py-3">Items</th>
            <th className="px-4 py-3">Total</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {orders.map((order) => (
            <tr key={order.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link
                  to={detailPath(order)}
                  className="font-mono text-xs font-medium text-brand-700 hover:underline"
                >
                  {order.orderNumber}
                </Link>
              </td>
              <td className="px-4 py-3 text-slate-600">{formatDateTime(order.createdAt)}</td>
              <td className="px-4 py-3">
                {counterpart === 'seller' ? order.seller.storeName : order.customer.fullName}
              </td>
              <td className="px-4 py-3">{order.itemCount}</td>
              <td className="px-4 py-3 font-medium">{formatPrice(order.totalInCents)}</td>
              <td className="px-4 py-3">
                <OrderStatusBadge status={order.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
