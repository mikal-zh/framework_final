import { NavLink } from 'react-router';

export function CartBadge() {
  return (
    <NavLink
      to="/cart"
      className="relative rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
    >
      Cart
    </NavLink>
  );
}
