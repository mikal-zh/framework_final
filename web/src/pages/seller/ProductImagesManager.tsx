import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { queryKeys } from '../../api/query-keys';
import {
  deleteProductImage,
  reorderProductImages,
  uploadProductImages,
} from '../../api/seller-products.api';
import type { Product, ProductImage } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Layout';
import { getApiErrorMessage } from '../../lib/api-error';

const MAX_IMAGES_PER_PRODUCT = 5;
const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Checks the selected files before uploading them, with the same rules as the API.
 * The API validates again (including the file signature): this is only for quick feedback.
 */
function validateSelectedFiles(files: File[], existingImageCount: number): string | null {
  if (existingImageCount + files.length > MAX_IMAGES_PER_PRODUCT) {
    return `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images.`;
  }
  const wrongTypeFile = files.find((file) => !ALLOWED_IMAGE_TYPES.includes(file.type));
  if (wrongTypeFile) {
    return `${wrongTypeFile.name}: only JPEG, PNG and WEBP images are allowed.`;
  }
  const tooLargeFile = files.find((file) => file.size > MAX_IMAGE_SIZE_BYTES);
  if (tooLargeFile) {
    return `${tooLargeFile.name}: images must be 2 MB or smaller.`;
  }
  return null;
}

export function ProductImagesManager({ product }: { product: Product }) {
  const queryClient = useQueryClient();
  const [images, setImages] = useState<ProductImage[]>(product.images);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const previewUrls = useMemo(
    () => selectedFiles.map((file) => URL.createObjectURL(file)),
    [selectedFiles],
  );

  useEffect(() => {
    return () => previewUrls.forEach((previewUrl) => URL.revokeObjectURL(previewUrl));
  }, [previewUrls]);

  const applyImages = (updatedImages: ProductImage[]) => {
    setImages(updatedImages);
    void queryClient.invalidateQueries({ queryKey: queryKeys.product(product.id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.allProducts });
  };
  const onError = (error: unknown) => toast.error(getApiErrorMessage(error));

  const uploadMutation = useMutation({
    mutationFn: () => uploadProductImages(product.id, selectedFiles),
    onSuccess: (updatedImages) => {
      applyImages(updatedImages);
      setSelectedFiles([]);
      toast.success('Images uploaded');
    },
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: (imageId: string) => deleteProductImage(product.id, imageId),
    onSuccess: applyImages,
    onError,
  });
  const reorderMutation = useMutation({
    mutationFn: (imageIds: string[]) => reorderProductImages(product.id, imageIds),
    onSuccess: applyImages,
    onError,
  });

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    const errorMessage = validateSelectedFiles(files, images.length);
    setValidationError(errorMessage);
    setSelectedFiles(errorMessage === null ? files : []);
    event.target.value = '';
  };

  const makeCover = (imageId: string) => {
    const reorderedIds = [
      imageId,
      ...images.map((image) => image.id).filter((id) => id !== imageId),
    ];
    reorderMutation.mutate(reorderedIds);
  };

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="font-semibold">Images</h2>
        <p className="text-sm text-slate-500">
          Up to {MAX_IMAGES_PER_PRODUCT} images (JPEG, PNG or WEBP, 2 MB max). The first image is
          the cover shown in the catalogue.
        </p>
      </div>

      {images.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, imageIndex) => (
            <li
              key={image.id}
              className="flex flex-col gap-2 rounded-lg border border-slate-200 p-2"
            >
              <img
                src={image.url}
                alt={image.originalFilename}
                className="aspect-square w-full rounded-md object-cover"
              />
              <div className="flex flex-wrap gap-1">
                {imageIndex === 0 ? (
                  <span className="px-2 py-1 text-xs font-medium text-brand-700">Cover</span>
                ) : (
                  <Button
                    variant="ghost"
                    className="px-2 py-1 text-xs"
                    onClick={() => makeCover(image.id)}
                    disabled={reorderMutation.isPending}
                  >
                    Make cover
                  </Button>
                )}
                <Button
                  variant="ghost"
                  className="px-2 py-1 text-xs text-red-600"
                  onClick={() => deleteMutation.mutate(image.id)}
                  disabled={deleteMutation.isPending}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No image yet.</p>
      )}

      {images.length < MAX_IMAGES_PER_PRODUCT && (
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
          <label htmlFor="product-images" className="text-sm font-medium text-slate-700">
            Add images
          </label>
          <input
            id="product-images"
            type="file"
            multiple
            accept={ALLOWED_IMAGE_TYPES.join(',')}
            onChange={handleFileSelection}
            className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-700"
          />
          {validationError && (
            <p role="alert" className="text-sm text-red-600">
              {validationError}
            </p>
          )}
          {previewUrls.length > 0 && (
            <div className="flex gap-2">
              {previewUrls.map((previewUrl) => (
                <img
                  key={previewUrl}
                  src={previewUrl}
                  alt="Selected file preview"
                  className="size-16 rounded-md object-cover"
                />
              ))}
            </div>
          )}
          <Button
            onClick={() => uploadMutation.mutate()}
            disabled={selectedFiles.length === 0}
            isLoading={uploadMutation.isPending}
          >
            Upload {selectedFiles.length > 0 ? `${selectedFiles.length} image(s)` : ''}
          </Button>
        </div>
      )}
    </Card>
  );
}
