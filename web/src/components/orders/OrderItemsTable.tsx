import type { OrderDetail } from '../../api/types';
import { formatPrice } from '../../lib/format';

export function OrderItemsTable({ order }: { order: OrderDetail }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase text-slate-500">
          <tr>
            <th className="py-2">Product</th>
            <th className="py-2">Unit price</th>
            <th className="py-2">Qty</th>
            <th className="py-2 text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {order.items.map((item) => (
            <tr key={item.id}>
              <td className="py-2 font-medium">{item.productNameSnapshot}</td>
              <td className="py-2">{formatPrice(item.unitPriceInCents)}</td>
              <td className="py-2">{item.quantity}</td>
              <td className="py-2 text-right">{formatPrice(item.subtotalInCents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} className="pt-3 font-semibold">
              Total
            </td>
            <td className="pt-3 text-right text-lg font-bold">{formatPrice(order.totalInCents)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function ShippingAddressBlock({ order }: { order: OrderDetail }) {
  const address = order.shippingAddress;
  return (
    <address className="text-sm not-italic leading-6 text-slate-700">
      <span className="font-medium text-slate-900">{address.recipientName}</span>
      <br />
      {address.street}
      <br />
      {address.postalCode} {address.city}
      <br />
      {address.phone}
    </address>
  );
}
