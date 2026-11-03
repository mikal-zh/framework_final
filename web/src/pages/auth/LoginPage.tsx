import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import type { Role } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Layout';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../lib/api-error';

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const HOME_PAGE_BY_ROLE: Record<Role, string> = {
  CUSTOMER: '/',
  SELLER: '/seller/dashboard',
  ADMIN: '/admin/users',
};

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const redirectTarget = (location.state as { from?: string } | null)?.from;

  if (user !== null) {
    return <Navigate to={HOME_PAGE_BY_ROLE[user.role]} replace />;
  }

  const onSubmit = async (formValues: LoginFormValues) => {
    setSubmitError(null);
    try {
      const loggedInUser = await login(formValues);
      navigate(redirectTarget ?? HOME_PAGE_BY_ROLE[loggedInUser.role], { replace: true });
    } catch (error) {
      setSubmitError(getApiErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="mb-1 text-xl font-semibold">Log in</h1>
        <p className="mb-6 text-sm text-slate-500">Welcome back to ShopDesk.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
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
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />
          {submitError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {submitError}
            </p>
          )}
          <Button type="submit" isLoading={isSubmitting}>
            Log in
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          No account yet?{' '}
          <Link to="/register" className="font-medium text-brand-600 hover:underline">
            Sign up
          </Link>
        </p>
      </Card>
    </div>
  );
}
