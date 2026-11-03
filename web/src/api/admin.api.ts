import { httpClient } from './http-client';
import type { Category, Paginated, Role, User } from './types';

export interface AdminUserFilters {
  search?: string;
  role?: Role;
  page?: number;
  limit?: number;
}

/**
 * Lists user accounts for administrators.
 */
export async function fetchAdminUsers(filters: AdminUserFilters): Promise<Paginated<User>> {
  const response = await httpClient.get<Paginated<User>>('/admin/users', { params: filters });
  return response.data;
}

/**
 * Suspends (`true`) or reactivates (`false`) an account.
 */
export async function setUserSuspension(userId: string, isSuspended: boolean): Promise<User> {
  const response = await httpClient.patch<User>(`/admin/users/${userId}/suspend`, {
    isSuspended,
  });
  return response.data;
}

/**
 * Creates a category; the API generates its slug.
 */
export async function createCategory(name: string): Promise<Category> {
  const response = await httpClient.post<Category>('/categories', { name });
  return response.data;
}

/**
 * Renames a category.
 */
export async function renameCategory(categoryId: string, name: string): Promise<Category> {
  const response = await httpClient.patch<Category>(`/categories/${categoryId}`, { name });
  return response.data;
}

/**
 * Deletes a category that no product uses (409 otherwise).
 */
export async function deleteCategory(categoryId: string): Promise<void> {
  await httpClient.delete(`/categories/${categoryId}`);
}
