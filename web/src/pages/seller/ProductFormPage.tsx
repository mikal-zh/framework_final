import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { fetchProduct } from '../../api/catalog.api';
import { queryKeys } from '../../api/query-keys';
import { createProduct, updateProduct } from '../../api/seller-products.api';
import type { Category, Product } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { SelectField, TextAreaField, TextField } from '../../components/ui/FormField';
import { Card, PageHeader } from '../../components/ui/Layout';
import { useCategories } from '../../hooks/useCategories';
import { getApiErrorMessage } from '../../lib/api-error';
import { centsToUnits, unitsToCents } from '../../lib/format';
import { ProductImagesManager } from './ProductImagesManager';

const productFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  description: z.string().trim().min(1, 'Description is required').max(2000),
  price: z.number({ error: 'Enter a price' }).positive('Price must be greater than 0'),
  stockQuantity: z.number({ error: 'Enter a quantity' }).int().min(0),
  categoryId: z.string().min(1, 'Choose a category'),
});

type ProductFormValues = z.infer<typeof productFormSchema>;

export function ProductFormPage() {
  const { productId } = useParams();
  const categoriesQuery = useCategories();
  const productQuery = useQuery({
    queryKey: queryKeys.product(productId ?? ''),
    queryFn: () => fetchProduct(productId ?? ''),
    enabled: productId !== undefined,
  });

  if (categoriesQuery.isPending || (productId !== undefined && productQuery.isPending)) {
    return <Spinner />;
  }
  if (categoriesQuery.isError) {
    return <ErrorState error={categoriesQuery.error} onRetry={() => categoriesQuery.refetch()} />;
  }
  if (productQuery.isError) {
    return <ErrorState error={productQuery.error} onRetry={() => productQuery.refetch()} />;
  }
  return <ProductForm categories={categoriesQuery.data} product={productQuery.data} />;
}

function ProductForm({ categories, product }: { categories: Category[]; product?: Product }) {
  const isEditing = product !== undefined;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: product && {
      name: product.name,
      description: product.description,
      price: centsToUnits(product.priceInCents),
      stockQuantity: product.stockQuantity,
      categoryId: product.category.id,
    },
  });

  const saveMutation = useMutation({
    mutationFn: (formValues: ProductFormValues) => {
      const payload = {
        name: formValues.name,
        description: formValues.description,
        priceInCents: unitsToCents(formValues.price),
        categoryId: formValues.categoryId,
      };
      return isEditing
        ? updateProduct(product.id, payload)
        : createProduct({ ...payload, stockQuantity: formValues.stockQuantity });
    },
    onSuccess: (savedProduct) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.allProducts });
      queryClient.setQueryData(queryKeys.product(savedProduct.id), savedProduct);
      if (isEditing) {
        toast.success('Product saved');
        return;
      }
      toast.success(`Product created with SKU ${savedProduct.sku}. You can now add images.`);
      navigate(`/seller/products/${savedProduct.id}/edit`, { replace: true });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  return (
    <>
      <PageHeader
        title={isEditing ? `Edit ${product.name}` : 'New product'}
        description={isEditing ? `SKU ${product.sku}` : 'The SKU is generated automatically.'}
        actions={
          <Link to="/seller/products" className="text-sm text-brand-600 hover:underline">
            ← Back to my products
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <form
            onSubmit={handleSubmit((formValues) => saveMutation.mutateAsync(formValues))}
            className="flex flex-col gap-4"
            noValidate
          >
            <TextField label="Name" error={errors.name?.message} {...register('name')} />
            <TextAreaField
              label="Description"
              rows={5}
              error={errors.description?.message}
              {...register('description')}
            />
            <div className="grid grid-cols-2 gap-4">
              <TextField
                label="Price ($)"
                type="number"
                step="0.01"
                min={0}
                error={errors.price?.message}
                {...register('price', { valueAsNumber: true })}
              />
              <TextField
                label="Stock"
                type="number"
                min={0}
                disabled={isEditing}
                hint={isEditing ? 'Change the stock from the Inventory page' : undefined}
                error={errors.stockQuantity?.message}
                {...register('stockQuantity', { valueAsNumber: true })}
              />
            </div>
            <SelectField
              label="Category"
              error={errors.categoryId?.message}
              {...register('categoryId')}
            >
              <option value="">Choose a category…</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </SelectField>
            <Button type="submit" isLoading={isSubmitting}>
              {isEditing ? 'Save changes' : 'Create product'}
            </Button>
          </form>
        </Card>
        {isEditing && <ProductImagesManager product={product} />}
      </div>
    </>
  );
}
