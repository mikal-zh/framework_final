import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { checkout } from '../../api/orders.api';
import { queryKeys } from '../../api/query-keys';
import { Button } from '../../components/ui/Button';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/FormField';
import { Card, PageHeader } from '../../components/ui/Layout';
import { useAuth } from '../../hooks/useAuth';
import { useCartQuery } from '../../hooks/useCart';
import { getApiErrorMessage, getApiErrorStatus } from '../../lib/api-error';
import { formatPrice } from '../../lib/format';

const HTTP_CONFLICT = 409;

const shippingSchema = z.object({
  recipientName: z.string().trim().min(1, 'Recipient name is required').max(120),
  street: z.string().trim().min(1, 'Street is required').max(120),
  city: z.string().trim().min(1, 'City is required').max(120),
  postalCode: z.string().trim().min(1, 'Postal code is required').max(12),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{6,20}$/, 'Enter a valid phone number'),
});

type ShippingFormValues = z.infer<typeof shippingSchema>;

export function CheckoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cartQuery = useCartQuery();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ShippingFormValues>({
    resolver: zodResolver(shippingSchema),
    defaultValues: { recipientName: user?.fullName ?? '' },
  });

  const checkoutMutation = useMutation({
    mutationFn: checkout,
    onSuccess: (checkoutResult) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      void queryClient.invalidateQueries({ queryKey: queryKeys.allMyOrders });
      void queryClient.invalidateQueries({ queryKey: queryKeys.allProducts });
      navigate(`/orders/confirmation/${checkoutResult.checkoutReference}`, { replace: true });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
      if (getApiErrorStatus(error) === HTTP_CONFLICT) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
        navigate('/cart');
      }
    },
  });

  if (cartQuery.isPending) {
    return <Spinner />;
  }
  if (cartQuery.isError) {
    return <ErrorState error={cartQuery.error} onRetry={() => cartQuery.refetch()} />;
  }
  if (cartQuery.data.items.length === 0 && !checkoutMutation.isSuccess) {
    return <Navigate to="/cart" replace />;
  }

  const cart = cartQuery.data;
  const sellerCount = new Set(cart.items.map((item) => item.product.seller.id)).size;

  return (
    <>
      <PageHeader
        title="Checkout"
        actions={
          <Link to="/cart" className="text-sm text-brand-600 hover:underline">
            ← Back to cart
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-semibold">Shipping address</h2>
          <form
            id="checkout-form"
            onSubmit={handleSubmit((formValues) => checkoutMutation.mutateAsync(formValues))}
            className="grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <div className="sm:col-span-2">
              <TextField
                label="Recipient name"
                autoComplete="name"
                error={errors.recipientName?.message}
                {...register('recipientName')}
              />
            </div>
            <div className="sm:col-span-2">
              <TextField
                label="Street"
                autoComplete="street-address"
                error={errors.street?.message}
                {...register('street')}
              />
            </div>
            <TextField
              label="City"
              autoComplete="address-level2"
              error={errors.city?.message}
              {...register('city')}
            />
            <TextField
              label="Postal code"
              autoComplete="postal-code"
              error={errors.postalCode?.message}
              {...register('postalCode')}
            />
            <TextField
              label="Phone"
              type="tel"
              autoComplete="tel"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </form>
        </Card>
        <Card className="flex h-fit flex-col gap-3">
          <h2 className="font-semibold">Order summary</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {cart.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-2">
                <span>
                  {item.quantity} × {item.product.name}
                </span>
                <span>{formatPrice(item.lineTotalInCents)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-slate-100 pt-3">
            <span className="font-semibold">Total</span>
            <span className="text-lg font-bold">{formatPrice(cart.totalInCents)}</span>
          </div>
          {sellerCount > 1 && (
            <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
              Your cart contains products from {sellerCount} stores: you will receive one order per
              store.
            </p>
          )}
          <Button type="submit" form="checkout-form" isLoading={isSubmitting}>
            Place order
          </Button>
        </Card>
      </div>
    </>
  );
}
