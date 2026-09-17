import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  INK,
  PAPER,
  contrastText,
  themedTint,
  tintedChipStyle,
} from "@/lib/utils/contrast";

function token(css: string, name: string): string {
  const match = css.match(new RegExp(`${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`missing ${name}`);
  return match[1].trim();
}

function lightness(hsl: string): number {
  const parts = hsl.split(/\s+/);
  const last = parts[parts.length - 1]?.replace("%", "");
  const value = Number(last);
  if (Number.isNaN(value)) throw new Error(`bad hsl ${hsl}`);
  return value;
}

describe("contrastText", () => {
  it("uses ink on light fills so yellow/white labels stay visible", () => {
    expect(contrastText("#ffffff")).toBe(INK);
    expect(contrastText("#FFC300")).toBe(INK);
    expect(contrastText("#fbbf24")).toBe(INK);
    expect(contrastText("#86efac")).toBe(INK);
  });

  it("uses paper on dark fills so navy/red labels stay visible", () => {
    expect(contrastText("#111827")).toBe(PAPER);
    expect(contrastText("#1C1F3A")).toBe(PAPER);
    expect(contrastText("#b91c1c")).toBe(PAPER);
    expect(contrastText("#c2410c")).toBe(PAPER);
  });

  it("falls back to ink when the swatch is missing or invalid", () => {
    expect(contrastText()).toBe(INK);
    expect(contrastText(null)).toBe(INK);
    expect(contrastText("orange")).toBe(INK);
    expect(contrastText("#fff")).toBe(INK);
  });
});

describe("tintedChipStyle", () => {
  it("mixes the swatch with theme foreground instead of raw light hex", () => {
    const style = tintedChipStyle("#FFC300");
    expect(style.backgroundColor).toContain("color-mix");
    expect(style.backgroundColor).toContain("#FFC300");
    expect(style.color).toContain("hsl(var(--foreground))");
    expect(style.color).toContain("#FFC300");
  });
});

describe("themedTint", () => {
  it("pulls group colors toward foreground so both themes stay readable", () => {
    expect(themedTint("#10b981")).toBe(
      "color-mix(in srgb, #10b981 68%, hsl(var(--foreground)))"
    );
    expect(themedTint(null)).toContain("hsl(var(--foreground))");
  });
});

describe("chart theme", () => {
  it("forces tooltip ink so Recharts cannot paint black on dark cards", async () => {
    const { chartTooltipStyle, chartTick } = await import("@/components/charts/theme");
    expect(chartTooltipStyle.color).toBe("hsl(var(--foreground))");
    expect(chartTick.fill).toBe("hsl(var(--muted-foreground))");
  });
});

describe("theme accent tokens", () => {
  const css = readFileSync(resolve("src/app/globals.css"), "utf8");
  const root = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
  const dark = css.slice(css.indexOf(".dark {"), css.indexOf("}", css.indexOf(".dark {")) + 1);

  it("keeps light accent-foreground as ink, not white-on-white", () => {
    expect(lightness(token(root, "--accent-foreground"))).toBeLessThan(30);
    expect(lightness(token(root, "--accent"))).toBeGreaterThan(80);
  });

  it("keeps dark accent-foreground as paper, not black-on-navy", () => {
    expect(lightness(token(dark, "--accent-foreground"))).toBeGreaterThan(90);
    expect(lightness(token(dark, "--accent"))).toBeLessThan(40);
  });

  it("does not reuse brand orange as the accent surface", () => {
    expect(token(root, "--accent")).not.toBe(token(root, "--primary"));
    expect(token(dark, "--accent")).not.toBe(token(dark, "--primary"));
  });

  it("keeps board density tokens at monday scale", () => {
    expect(token(root, "--board-row-h")).toBe("36px");
    expect(token(root, "--board-group-rail")).toBe("6px");
  });
});

describe("checkbox box", () => {
  it("keeps an unchecked fill and ink border so the box reads on light and dark cards", () => {
    const src = readFileSync(resolve("src/components/ui/checkbox.tsx"), "utf8");
    expect(src).toContain("border-foreground/50");
    expect(src).toContain("bg-background");
    expect(src).toContain("data-[state=checked]:border-primary");
  });
});

describe("status select cell", () => {
  it("centers the label instead of line-clamping it to the top of the row", () => {
    const src = readFileSync(resolve("src/components/table-view/inline-cell.tsx"), "utf8");
    expect(src).toContain("[&>span]:line-clamp-none");
    expect(src).toContain("[&>span]:!flex");
    expect(src).toContain("[&>span]:items-center");
    expect(src).not.toContain("items-stretch");
  });
});

describe("brand remaps", () => {
  const css = readFileSync(resolve("src/app/globals.css"), "utf8");

  it("does not ship cyan or violet hex on orange badge or tab fills", () => {
    const rules = [
      css.slice(css.indexOf(".orbit-badge-cyan"), css.indexOf(".orbit-badge-emerald")),
      css.slice(css.indexOf(".orbit-badge-violet"), css.indexOf(".orbit-badge-emerald")),
      css.slice(css.indexOf(".orbit-tab-active"), css.indexOf("/* Light mode tabs */")),
    ].join("\n");
    expect(rules).not.toMatch(/#67e8f9|#c4b5fd/i);
  });
});
