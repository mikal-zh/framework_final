import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { fetchAdminUsers, setUserSuspension } from '../../api/admin.api';
import { queryKeys } from '../../api/query-keys';
import type { Role, User } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { SelectField, TextField } from '../../components/ui/FormField';
import { Badge, PageHeader } from '../../components/ui/Layout';
import { Pagination } from '../../components/ui/Pagination';
import { useAuth } from '../../hooks/useAuth';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getApiErrorMessage } from '../../lib/api-error';
import { formatDate, humanizeEnum } from '../../lib/format';

const USERS_PAGE_SIZE = 15;
const ROLES: Role[] = ['CUSTOMER', 'SELLER', 'ADMIN'];

export function AdminUsersPage() {
  const [searchInput, setSearchInput] = useState('');
  const [role, setRole] = useState<Role | undefined>();
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchInput);
  const filters = { search: search || undefined, role, page, limit: USERS_PAGE_SIZE };

  const usersQuery = useQuery({
    queryKey: queryKeys.adminUsers(filters),
    queryFn: () => fetchAdminUsers(filters),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Users"
        description="Suspending a seller hides all their products from the catalogue."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <TextField
            label="Search"
            name="search"
            type="search"
            placeholder="Email, name or store…"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <SelectField
          label="Role"
          name="role"
          value={role ?? ''}
          onChange={(event) => {
            setRole((event.target.value || undefined) as Role | undefined);
            setPage(1);
          }}
        >
          <option value="">All roles</option>
          {ROLES.map((roleOption) => (
            <option key={roleOption} value={roleOption}>
              {humanizeEnum(roleOption)}
            </option>
          ))}
        </SelectField>
      </div>

      {usersQuery.isPending && <SkeletonRows />}
      {usersQuery.isError && (
        <ErrorState error={usersQuery.error} onRetry={() => usersQuery.refetch()} />
      )}
      {usersQuery.data?.data.length === 0 && <EmptyState title="No user found" />}
      {usersQuery.data && usersQuery.data.data.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersQuery.data.data.map((user) => (
                  <UserRow key={user.id} user={user} />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={usersQuery.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}

function UserRow({ user }: { user: User }) {
  const { user: currentAdmin } = useAuth();
  const queryClient = useQueryClient();
  const suspensionMutation = useMutation({
    mutationFn: () => setUserSuspension(user.id, !user.isSuspended),
    onSuccess: (updatedUser) => {
      toast.success(
        `${updatedUser.fullName} ${updatedUser.isSuspended ? 'suspended' : 'reactivated'}`,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.allAdminUsers });
      void queryClient.invalidateQueries({ queryKey: queryKeys.allProducts });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });
  const isCurrentAdmin = currentAdmin?.id === user.id;

  const handleToggle = () => {
    const action = user.isSuspended ? 'Reactivate' : 'Suspend';
    if (window.confirm(`${action} ${user.fullName}?`)) {
      suspensionMutation.mutate();
    }
  };

  return (
    <tr>
      <td className="px-4 py-3">
        <p className="font-medium">
          {user.fullName}
          {user.storeName && <span className="text-slate-500"> · {user.storeName}</span>}
        </p>
        <p className="text-xs text-slate-500">{user.email}</p>
      </td>
      <td className="px-4 py-3">{humanizeEnum(user.role)}</td>
      <td className="px-4 py-3 text-slate-600">{formatDate(user.createdAt)}</td>
      <td className="px-4 py-3">
        {user.isSuspended ? (
          <Badge tone="danger">Suspended</Badge>
        ) : (
          <Badge tone="success">Active</Badge>
        )}
      </td>
      <td className="px-4 py-3 text-right">
        {!isCurrentAdmin && (
          <Button
            variant={user.isSuspended ? 'secondary' : 'danger'}
            isLoading={suspensionMutation.isPending}
            onClick={handleToggle}
          >
            {user.isSuspended ? 'Reactivate' : 'Suspend'}
          </Button>
        )}
      </td>
    </tr>
  );
}
