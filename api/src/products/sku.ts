const CATEGORY_PREFIX_LENGTH = 3;
const SELLER_SHORT_ID_LENGTH = 4;
const SEQUENCE_DIGITS = 5;
const PREFIX_PADDING_CHARACTER = 'X';

/**
 * Builds a stock keeping unit such as `ELE-7F3A-00042`.
 *
 * - `ELE`   : first three letters of the category name, upper-cased.
 * - `7F3A`  : first four characters of the seller id, so SKUs of different sellers never collide.
 * - `00042` : the seller's own product sequence, zero-padded.
 *
 * @param categoryName - Name of the product category (e.g. "Electronics").
 * @param sellerId - UUID of the seller.
 * @param sequence - Value of the seller's `productSequence` counter for this product.
 * @returns The formatted SKU.
 */
export function formatSku(
  categoryName: string,
  sellerId: string,
  sequence: number,
): string {
  const categoryPrefix = categoryName
    .replace(/[^a-z]/gi, '')
    .toUpperCase()
    .slice(0, CATEGORY_PREFIX_LENGTH)
    .padEnd(CATEGORY_PREFIX_LENGTH, PREFIX_PADDING_CHARACTER);
  const sellerShortId = sellerId
    .replace(/-/g, '')
    .slice(0, SELLER_SHORT_ID_LENGTH)
    .toUpperCase();
  const paddedSequence = String(sequence).padStart(SEQUENCE_DIGITS, '0');
  return `${categoryPrefix}-${sellerShortId}-${paddedSequence}`;
}
