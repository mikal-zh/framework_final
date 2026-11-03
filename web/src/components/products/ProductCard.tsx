import { Link } from 'react-router';
import type { Product } from '../../api/types';
import { formatPrice } from '../../lib/format';
import { ProductImageView } from './ProductImageView';
import { StockBadge } from './StockBadge';

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <ProductImageView
        image={product.images[0]}
        alt={product.name}
        className="aspect-[4/3] w-full"
      />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {product.category.name}
          </p>
          <StockBadge product={product} />
        </div>
        <h2 className="font-semibold text-slate-900 group-hover:text-brand-700">{product.name}</h2>
        <p className="line-clamp-2 text-sm text-slate-500">{product.description}</p>
        <div className="mt-auto flex items-end justify-between pt-2">
          <p className="text-lg font-bold text-slate-900">{formatPrice(product.priceInCents)}</p>
          <p className="text-xs text-slate-500">by {product.seller.storeName}</p>
        </div>
      </div>
    </Link>
  );
}
