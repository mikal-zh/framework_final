import type { Product } from '../../api/types';
import { Badge } from '../ui/Layout';

export function StockBadge({
  product,
}: {
  product: Pick<Product, 'stockQuantity' | 'isLowStock'>;
}) {
  if (product.stockQuantity === 0) {
    return <Badge tone="danger">Out of stock</Badge>;
  }
  if (product.isLowStock) {
    return <Badge tone="warning">Only {product.stockQuantity} left</Badge>;
  }
  return <Badge tone="success">In stock</Badge>;
}
