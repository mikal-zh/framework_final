/**
 * Turns a human readable name into a URL-friendly slug: `"Home & Garden"` → `"home-garden"`.
 *
 * @param name - Text to convert.
 * @returns Lower-case words separated by single hyphens.
 */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
