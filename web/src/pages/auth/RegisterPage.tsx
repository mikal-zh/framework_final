import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { SelectField, TextField } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Layout';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../lib/api-error';

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72;
const PASSWORD_STRENGTH_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;

const registerSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required').max(100),
    email: z.email('Enter a valid email'),
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `At least ${PASSWORD_MIN_LENGTH} characters`)
      .max(PASSWORD_MAX_LENGTH)
      .regex(PASSWORD_STRENGTH_PATTERN, 'Use upper-case, lower-case letters and a digit'),
    role: z.enum(['CUSTOMER', 'SELLER']),
    storeName: z.string().trim().max(100).optional(),
  })
  .refine((formValues) => formValues.role !== 'SELLER' || Boolean(formValues.storeName), {
    message: 'Store name is required for sellers',
    path: ['storeName'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { user, register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'CUSTOMER' },
  });
  const selectedRole = watch('role');

  if (user !== null) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = async (formValues: RegisterFormValues) => {
    setSubmitError(null);
    try {
      const createdUser = await registerAccount({
        ...formValues,
        storeName: formValues.role === 'SELLER' ? formValues.storeName : undefined,
      });
      navigate(createdUser.role === 'SELLER' ? '/seller/products' : '/', { replace: true });
    } catch (error) {
      setSubmitError(getApiErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="mb-1 text-xl font-semibold">Create an account</h1>
        <p className="mb-6 text-sm text-slate-500">Shop as a customer or open your own store.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <SelectField label="I want to" error={errors.role?.message} {...register('role')}>
            <option value="CUSTOMER">Buy products (customer)</option>
            <option value="SELLER">Sell products (seller)</option>
          </SelectField>
          <TextField
            label="Full name"
            autoComplete="name"
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          {selectedRole === 'SELLER' && (
            <TextField
              label="Store name"
              error={errors.storeName?.message}
              {...register('storeName')}
            />
          )}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="new-password"
            hint="8+ characters with upper-case, lower-case letters and a digit"
            error={errors.password?.message}
            {...register('password')}
          />
          {submitError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {submitError}
            </p>
          )}
          <Button type="submit" isLoading={isSubmitting}>
            Create account
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-brand-600 hover:underline">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  );
}
