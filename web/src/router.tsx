import { createBrowserRouter } from 'react-router';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/routing/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { CartPage } from './pages/cart/CartPage';
import { CatalogPage } from './pages/catalog/CatalogPage';
import { ProductDetailPage } from './pages/catalog/ProductDetailPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProductFormPage } from './pages/seller/ProductFormPage';
import { SellerProductsPage } from './pages/seller/SellerProductsPage';

/**
 * Every page of the app. Protected pages are wrapped in `ProtectedRoute` with the roles allowed.
 */
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <CatalogPage /> },
      { path: '/products/:productId', element: <ProductDetailPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      {
        path: '/cart',
        element: (
          <ProtectedRoute roles={['CUSTOMER']}>
            <CartPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/seller/products',
        element: (
          <ProtectedRoute roles={['SELLER']}>
            <SellerProductsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/seller/products/new',
        element: (
          <ProtectedRoute roles={['SELLER']}>
            <ProductFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/seller/products/:productId/edit',
        element: (
          <ProtectedRoute roles={['SELLER']}>
            <ProductFormPage />
          </ProtectedRoute>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
