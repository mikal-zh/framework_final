import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { fetchProduct } from '../../api/catalog.api';
import { queryKeys } from '../../api/query-keys';
import type { Product } from '../../api/types';
import { ProductImageView } from '../../components/products/ProductImageView';
import { StockBadge } from '../../components/products/StockBadge';
import { Button } from '../../components/ui/Button';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { Card } from '../../components/ui/Layout';
import { useAuth } from '../../hooks/useAuth';
import { useCartMutations } from '../../hooks/useCart';
import { formatPrice } from '../../lib/format';

export function ProductDetailPage() {
  const { productId = '' } = useParams();
  const productQuery = useQuery({
    queryKey: queryKeys.product(productId),
    queryFn: () => fetchProduct(productId),
  });

  if (productQuery.isPending) {
    return <Spinner />;
  }
  if (productQuery.isError) {
    return <ErrorState error={productQuery.error} onRetry={() => productQuery.refetch()} />;
  }
  return <ProductDetail product={productQuery.data} />;
}

function ProductDetail({ product }: { product: Product }) {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const selectedImage = product.images[selectedImageIndex];

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <ProductImageView
          image={selectedImage}
          alt={product.name}
          className="aspect-square w-full rounded-xl border border-slate-200"
        />
        {product.images.length > 1 && (
          <div className="flex gap-2" role="list" aria-label="Product images">
            {product.images.map((image, imageIndex) => (
              <button
                key={image.id}
                type="button"
                role="listitem"
                aria-label={`Show image ${imageIndex + 1}`}
                aria-current={imageIndex === selectedImageIndex}
                onClick={() => setSelectedImageIndex(imageIndex)}
                className={`size-16 overflow-hidden rounded-lg border-2 ${
                  imageIndex === selectedImageIndex ? 'border-brand-500' : 'border-transparent'
                }`}
              >
                <img src={image.url} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <Link to="/" className="text-sm text-brand-600 hover:underline">
          ← Back to the catalogue
        </Link>
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
            {product.category.name}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">{product.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sold by <span className="font-medium">{product.seller.storeName}</span> · SKU{' '}
            <span className="font-mono">{product.sku}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-3xl font-bold">{formatPrice(product.priceInCents)}</p>
          <StockBadge product={product} />
        </div>
        <p className="whitespace-pre-line text-slate-700">{product.description}</p>
        <AddToCartPanel product={product} />
      </div>
    </div>
  );
}

function AddToCartPanel({ product }: { product: Product }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addItem } = useCartMutations();
  const [quantity, setQuantity] = useState(1);

  if (user !== null && user.role !== 'CUSTOMER') {
    return <Card className="text-sm text-slate-500">Only customer accounts can buy products.</Card>;
  }
  if (product.stockQuantity === 0) {
    return <Card className="text-sm text-slate-500">This product is currently out of stock.</Card>;
  }

  const handleAddToCart = () => {
    if (user === null) {
      navigate('/login', { state: { from: `/products/${product.id}` } });
      return;
    }
    addItem.mutate(
      { productId: product.id, quantity },
      {
        onSuccess: () =>
          toast.success(`${quantity} × ${product.name} added to your cart`, {
            action: { label: 'View cart', onClick: () => navigate('/cart') },
          }),
      },
    );
  };

  return (
    <Card className="flex flex-wrap items-end gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Quantity
        <input
          type="number"
          min={1}
          max={product.stockQuantity}
          value={quantity}
          onChange={(event) =>
            setQuantity(
              Math.min(product.stockQuantity, Math.max(1, Number(event.target.value) || 1)),
            )
          }
          className="w-24 rounded-lg border border-slate-300 px-3 py-2"
        />
      </label>
      <Button onClick={handleAddToCart} isLoading={addItem.isPending}>
        Add to cart
      </Button>
    </Card>
  );
}
