import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';

/**
 * Gives access to the logged-in user and the login / register / logout actions.
 * Must be used inside `<AuthProvider>`.
 */
export function useAuth(): AuthContextValue {
  const authContext = useContext(AuthContext);
  if (authContext === null) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return authContext;
}
