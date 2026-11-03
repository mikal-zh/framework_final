import { NavLink } from 'react-router';
import { useCartQuery } from '../../hooks/useCart';

export function CartBadge() {
  const { data: cart } = useCartQuery();
  const itemCount = cart?.itemCount ?? 0;

  return (
    <NavLink
      to="/cart"
      className="relative rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
    >
      Cart
      {itemCount > 0 && (
        <span
          aria-label={`${itemCount} items in cart`}
          className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white"
        >
          {itemCount}
        </span>
      )}
    </NavLink>
  );
}
