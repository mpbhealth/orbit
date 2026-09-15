/** Ink on a light fill, paper on a dark fill. */
export const INK = "#111827";
export const PAPER = "#f8fafc";

function hexYiq(color?: string | null): number | null {
  if (!color || !color.startsWith("#") || color.length < 7) return null;
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return null;
  return (r * 299 + g * 587 + b * 114) / 1000;
}

function isHex(color?: string | null): color is string {
  return Boolean(color && color.startsWith("#") && color.length >= 7);
}

/** Text color that stays readable on a solid `color` fill. */
export function contrastText(color?: string | null): string {
  const yiq = hexYiq(color);
  if (yiq === null) return INK;
  return yiq >= 150 ? INK : PAPER;
}

/**
 * Tinted chip (tags, outline badges) that stays readable on both
 * light cards and dark chrome by mixing the swatch with --foreground.
 */
export function tintedChipStyle(color?: string | null): {
  backgroundColor: string;
  color: string;
} {
  const swatch = isHex(color) ? color : "#6b7280";
  return {
    backgroundColor: `color-mix(in srgb, ${swatch} 18%, transparent)`,
    color: `color-mix(in srgb, ${swatch} 58%, hsl(var(--foreground)))`,
  };
}

/** Colored label (group titles) that never washes out against the page. */
export function themedTint(color?: string | null): string {
  const swatch = isHex(color) ? color : "hsl(var(--foreground))";
  return `color-mix(in srgb, ${swatch} 68%, hsl(var(--foreground)))`;
}
