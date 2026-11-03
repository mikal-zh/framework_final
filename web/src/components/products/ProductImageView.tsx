import type { ProductImage } from '../../api/types';

interface ProductImageViewProps {
  image: ProductImage | undefined;
  alt: string;
  className?: string;
}

export function ProductImageView({ image, alt, className = '' }: ProductImageViewProps) {
  if (image === undefined) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-3xl text-slate-400 ${className}`}
        aria-label={`${alt} (no image)`}
        role="img"
      >
        🛍️
      </div>
    );
  }
  return (
    <img
      src={image.url}
      alt={alt}
      loading="lazy"
      className={`bg-slate-100 object-cover ${className}`}
    />
  );
}
