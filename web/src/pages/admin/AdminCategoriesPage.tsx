import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { createCategory, deleteCategory, renameCategory } from '../../api/admin.api';
import { queryKeys } from '../../api/query-keys';
import type { Category } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/FormField';
import { Card, PageHeader } from '../../components/ui/Layout';
import { useCategories } from '../../hooks/useCategories';
import { getApiErrorMessage } from '../../lib/api-error';

export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const categoriesQuery = useCategories();
  const [newCategoryName, setNewCategoryName] = useState('');
  const refreshCategories = () => queryClient.invalidateQueries({ queryKey: queryKeys.categories });

  const createMutation = useMutation({
    mutationFn: createCategory,
    onSuccess: (category) => {
      toast.success(`Category "${category.name}" created`);
      setNewCategoryName('');
      void refreshCategories();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handleCreate = (event: FormEvent) => {
    event.preventDefault();
    if (newCategoryName.trim()) {
      createMutation.mutate(newCategoryName.trim());
    }
  };

  return (
    <>
      <PageHeader title="Categories" description="Categories sellers can assign to products." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit">
          <h2 className="mb-4 font-semibold">New category</h2>
          <form onSubmit={handleCreate} className="flex flex-col gap-3">
            <TextField
              label="Name"
              name="categoryName"
              value={newCategoryName}
              onChange={(event) => setNewCategoryName(event.target.value)}
            />
            <Button
              type="submit"
              disabled={!newCategoryName.trim()}
              isLoading={createMutation.isPending}
            >
              Create
            </Button>
          </form>
        </Card>
        <div className="lg:col-span-2">
          {categoriesQuery.isPending && <SkeletonRows />}
          {categoriesQuery.isError && (
            <ErrorState error={categoriesQuery.error} onRetry={() => categoriesQuery.refetch()} />
          )}
          {categoriesQuery.data?.length === 0 && <EmptyState title="No category yet" />}
          {categoriesQuery.data && categoriesQuery.data.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
              {categoriesQuery.data.map((category) => (
                <CategoryRow key={category.id} category={category} onChanged={refreshCategories} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

function CategoryRow({ category, onChanged }: { category: Category; onChanged: () => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const onError = (error: unknown) => toast.error(getApiErrorMessage(error));

  const renameMutation = useMutation({
    mutationFn: () => renameCategory(category.id, name.trim()),
    onSuccess: () => {
      toast.success('Category renamed');
      setIsEditing(false);
      onChanged();
    },
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteCategory(category.id),
    onSuccess: () => {
      toast.success(`Category "${category.name}" deleted`);
      onChanged();
    },
    onError,
  });

  const handleRename = (event: FormEvent) => {
    event.preventDefault();
    renameMutation.mutate();
  };

  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      {isEditing ? (
        <form onSubmit={handleRename} className="flex flex-1 items-center gap-2">
          <label className="sr-only" htmlFor={`category-${category.id}`}>
            New name for {category.name}
          </label>
          <input
            id={`category-${category.id}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            autoFocus
          />
          <Button type="submit" isLoading={renameMutation.isPending} disabled={!name.trim()}>
            Save
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setName(category.name);
              setIsEditing(false);
            }}
          >
            Cancel
          </Button>
        </form>
      ) : (
        <>
          <div>
            <p className="font-medium">{category.name}</p>
            <p className="font-mono text-xs text-slate-500">{category.slug}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              Rename
            </Button>
            <Button
              variant="ghost"
              className="text-red-600"
              isLoading={deleteMutation.isPending}
              onClick={() => {
                if (window.confirm(`Delete the category "${category.name}"?`)) {
                  deleteMutation.mutate();
                }
              }}
            >
              Delete
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
