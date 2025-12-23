/**
 * Generate a unique slug from a name
 * 
 * @param name - The name to convert to a slug
 * @returns A URL-safe slug with a random suffix
 */
export function generateSlug(name: string): string {
  const baseSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  return `${baseSlug}-${randomSuffix}`;
}

