import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Role } from '../../api/types';
import { useAuth } from '../../hooks/useAuth';
import { Spinner } from '../ui/Feedback';

interface ProtectedRouteProps {
  roles?: Role[];
  children: ReactNode;
}

/**
 * Client-side route guard: guests are sent to `/login` (and come back after logging in),
 * users with the wrong role are sent to the catalogue.
 * This is only for user experience: the API enforces the same rules with 401 / 403.
 */
export function ProtectedRoute({ roles, children }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <Spinner label="Checking your session…" />;
  }
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles !== undefined && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}
