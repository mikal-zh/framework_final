import type { ReactNode } from 'react';
import { createBrowserRouter } from 'react-router';
import type { Role } from './api/types';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/routing/ProtectedRoute';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { CartPage } from './pages/cart/CartPage';
import { CheckoutPage } from './pages/cart/CheckoutPage';
import { CatalogPage } from './pages/catalog/CatalogPage';
import { ProductDetailPage } from './pages/catalog/ProductDetailPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { MyOrderDetailPage } from './pages/orders/MyOrderDetailPage';
import { MyOrdersPage } from './pages/orders/MyOrdersPage';
import { OrderConfirmationPage } from './pages/orders/OrderConfirmationPage';
import { DashboardPage } from './pages/seller/DashboardPage';
import { InventoryPage } from './pages/seller/InventoryPage';
import { ProductFormPage } from './pages/seller/ProductFormPage';
import { SellerOrderDetailPage } from './pages/seller/SellerOrderDetailPage';
import { SellerOrdersPage } from './pages/seller/SellerOrdersPage';
import { SellerProductsPage } from './pages/seller/SellerProductsPage';

/**
 * Declares a page reserved to some roles. Guests are redirected to the login page.
 */
function restrictedTo(roles: Role[], page: ReactNode) {
  return <ProtectedRoute roles={roles}>{page}</ProtectedRoute>;
}

/**
 * Every page of the app, grouped by audience.
 */
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <CatalogPage /> },
      { path: '/products/:productId', element: <ProductDetailPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },

      { path: '/cart', element: restrictedTo(['CUSTOMER'], <CartPage />) },
      { path: '/checkout', element: restrictedTo(['CUSTOMER'], <CheckoutPage />) },
      { path: '/orders', element: restrictedTo(['CUSTOMER'], <MyOrdersPage />) },
      {
        path: '/orders/confirmation/:checkoutReference',
        element: restrictedTo(['CUSTOMER'], <OrderConfirmationPage />),
      },
      { path: '/orders/:orderId', element: restrictedTo(['CUSTOMER'], <MyOrderDetailPage />) },

      { path: '/seller/dashboard', element: restrictedTo(['SELLER'], <DashboardPage />) },
      { path: '/seller/products', element: restrictedTo(['SELLER'], <SellerProductsPage />) },
      { path: '/seller/products/new', element: restrictedTo(['SELLER'], <ProductFormPage />) },
      {
        path: '/seller/products/:productId/edit',
        element: restrictedTo(['SELLER'], <ProductFormPage />),
      },
      { path: '/seller/inventory', element: restrictedTo(['SELLER'], <InventoryPage />) },
      { path: '/seller/orders', element: restrictedTo(['SELLER'], <SellerOrdersPage />) },
      {
        path: '/seller/orders/:orderId',
        element: restrictedTo(['SELLER'], <SellerOrderDetailPage />),
      },

      { path: '/admin/categories', element: restrictedTo(['ADMIN'], <AdminCategoriesPage />) },
      { path: '/admin/users', element: restrictedTo(['ADMIN'], <AdminUsersPage />) },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
