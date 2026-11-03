import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import type { Role } from '../../api/types';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../ui/Button';
import { CartBadge } from './CartBadge';

interface NavigationLink {
  to: string;
  label: string;
}

const LINKS_BY_ROLE: Record<Role | 'GUEST', NavigationLink[]> = {
  GUEST: [{ to: '/', label: 'Catalogue' }],
  CUSTOMER: [
    { to: '/', label: 'Catalogue' },
    { to: '/orders', label: 'My orders' },
  ],
  SELLER: [
    { to: '/', label: 'Catalogue' },
    { to: '/seller/dashboard', label: 'Dashboard' },
    { to: '/seller/products', label: 'My products' },
    { to: '/seller/inventory', label: 'Inventory' },
    { to: '/seller/orders', label: 'Orders' },
  ],
  ADMIN: [
    { to: '/', label: 'Catalogue' },
    { to: '/admin/categories', label: 'Categories' },
    { to: '/admin/users', label: 'Users' },
  ],
};

const linkClassName = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
  }`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const links = LINKS_BY_ROLE[user?.role ?? 'GUEST'];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="text-lg font-bold tracking-tight text-brand-700">
          ShopDesk
        </Link>

        <button
          type="button"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-expanded={isMenuOpen}
          aria-controls="main-navigation"
          onClick={() => setIsMenuOpen((wasOpen) => !wasOpen)}
        >
          <span className="sr-only">Toggle navigation</span>☰
        </button>

        <nav
          id="main-navigation"
          className={`${isMenuOpen ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col gap-1 border-b border-slate-200 bg-white p-4 md:static md:flex md:flex-1 md:flex-row md:items-center md:border-0 md:p-0`}
          onClick={() => setIsMenuOpen(false)}
        >
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end className={linkClassName}>
              {link.label}
            </NavLink>
          ))}

          <div className="flex flex-col gap-2 md:ml-auto md:flex-row md:items-center">
            {user?.role === 'CUSTOMER' && <CartBadge />}
            {user === null ? (
              <>
                <NavLink to="/login" className={linkClassName}>
                  Log in
                </NavLink>
                <Link
                  to="/register"
                  className="rounded-lg bg-brand-600 px-3 py-2 text-center text-sm font-medium text-white hover:bg-brand-700"
                >
                  Sign up
                </Link>
              </>
            ) : (
              <>
                <span className="px-3 text-sm text-slate-500">
                  {user.storeName ?? user.fullName}
                </span>
                <Button variant="secondary" onClick={handleLogout}>
                  Log out
                </Button>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
