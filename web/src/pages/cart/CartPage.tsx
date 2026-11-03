import { Link } from 'react-router';
import type { CartItem } from '../../api/types';
import { ProductImageView } from '../../components/products/ProductImageView';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { Badge, Card, PageHeader } from '../../components/ui/Layout';
import { useCartMutations, useCartQuery } from '../../hooks/useCart';
import { formatPrice } from '../../lib/format';

export function CartPage() {
  const cartQuery = useCartQuery();

  if (cartQuery.isPending) {
    return <SkeletonRows />;
  }
  if (cartQuery.isError) {
    return <ErrorState error={cartQuery.error} onRetry={() => cartQuery.refetch()} />;
  }

  const cart = cartQuery.data;
  const hasUnavailableItems = cart.items.some((item) => !item.isAvailable);

  if (cart.items.length === 0) {
    return (
      <>
        <PageHeader title="Your cart" />
        <EmptyState
          title="Your cart is empty"
          description="Browse the catalogue and add products to your cart."
          action={
            <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">
              Go to the catalogue
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Your cart" description={`${cart.itemCount} item(s)`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <ul className="flex flex-col gap-3 lg:col-span-2">
          {cart.items.map((item) => (
            <CartLine key={item.id} item={item} />
          ))}
        </ul>
        <Card className="flex h-fit flex-col gap-4">
          <h2 className="font-semibold">Summary</h2>
          <div className="flex justify-between text-sm">
            <span>Total</span>
            <span className="text-lg font-bold">{formatPrice(cart.totalInCents)}</span>
          </div>
          {hasUnavailableItems && (
            <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Some items are no longer available in the requested quantity. Update or remove them
              before checking out.
            </p>
          )}
          <Link
            to="/checkout"
            aria-disabled={hasUnavailableItems}
            className={`rounded-lg px-4 py-2 text-center text-sm font-medium text-white ${
              hasUnavailableItems
                ? 'pointer-events-none bg-brand-600/50'
                : 'bg-brand-600 hover:bg-brand-700'
            }`}
          >
            Proceed to checkout
          </Link>
        </Card>
      </div>
    </>
  );
}

function CartLine({ item }: { item: CartItem }) {
  const { updateItem, removeItem } = useCartMutations();
  const isUpdating = updateItem.isPending || removeItem.isPending;

  return (
    <li className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <ProductImageView
        image={item.product.images[0]}
        alt={item.product.name}
        className="size-20 shrink-0 rounded-lg"
      />
      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to={`/products/${item.product.id}`}
            className="font-medium text-slate-900 hover:text-brand-700"
          >
            {item.product.name}
          </Link>
          <p className="text-sm text-slate-500">
            {formatPrice(item.product.priceInCents)} · {item.product.seller.storeName}
          </p>
          {!item.isAvailable && (
            <Badge tone="warning">Only {item.product.stockQuantity} available</Badge>
          )}
        </div>
        <div className="flex items-center gap-3">
          <label className="sr-only" htmlFor={`quantity-${item.id}`}>
            Quantity of {item.product.name}
          </label>
          <input
            key={item.quantity}
            id={`quantity-${item.id}`}
            type="number"
            min={1}
            max={Math.max(item.product.stockQuantity, 1)}
            defaultValue={item.quantity}
            disabled={isUpdating}
            onBlur={(event) => {
              const newQuantity = Number(event.target.value);
              if (newQuantity >= 1 && newQuantity !== item.quantity) {
                updateItem.mutate({ cartItemId: item.id, quantity: newQuantity });
              }
            }}
            className="w-20 rounded-lg border border-slate-300 px-2 py-1"
          />
          <p className="w-24 text-right font-semibold">{formatPrice(item.lineTotalInCents)}</p>
          <Button
            variant="ghost"
            aria-label={`Remove ${item.product.name}`}
            disabled={isUpdating}
            onClick={() => removeItem.mutate(item.id)}
          >
            ✕
          </Button>
        </div>
      </div>
    </li>
  );
}
