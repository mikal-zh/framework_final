import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { addCartItem, fetchCart, removeCartItem, updateCartItem } from '../api/cart.api';
import { queryKeys } from '../api/query-keys';
import type { Cart } from '../api/types';
import { getApiErrorMessage } from '../lib/api-error';
import { useAuth } from './useAuth';

/**
 * Loads the customer's cart. Disabled for guests, sellers and admins (they have no cart).
 */
export function useCartQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.cart,
    queryFn: fetchCart,
    enabled: user?.role === 'CUSTOMER',
  });
}

/**
 * Cart mutations. Each API call returns the full updated cart, which is written straight
 * into the query cache so every component showing the cart updates without reloading.
 */
export function useCartMutations() {
  const queryClient = useQueryClient();
  const onSuccess = (cart: Cart) => queryClient.setQueryData(queryKeys.cart, cart);
  const onError = (error: unknown) => toast.error(getApiErrorMessage(error));

  const addItem = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      addCartItem(productId, quantity),
    onSuccess,
    onError,
  });
  const updateItem = useMutation({
    mutationFn: ({ cartItemId, quantity }: { cartItemId: string; quantity: number }) =>
      updateCartItem(cartItemId, quantity),
    onSuccess,
    onError,
  });
  const removeItem = useMutation({
    mutationFn: (cartItemId: string) => removeCartItem(cartItemId),
    onSuccess,
    onError,
  });

  return { addItem, updateItem, removeItem };
}
