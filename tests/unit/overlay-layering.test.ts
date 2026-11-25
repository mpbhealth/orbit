import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// ITSTS #4626: the item drawer sits at z-[60]. Overlays it opens (Select,
// Popover, DropdownMenu, Tooltip, Dialog) are portaled to <body>; when they sat
// at z-50 they opened *behind* the drawer, Radix disabled pointer events on the
// rest of the page, and the next click landed on whatever hidden option was
// under the cursor (an assignee was picked "on its own").

const root = join(__dirname, "..", "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

function zIndexes(source: string): number[] {
  return [...source.matchAll(/(?<![\w-])z-(?:\[(\d+)\]|(\d+))(?![\w-])/g)].map((m) =>
    Number(m[1] ?? m[2]),
  );
}

function drawerZ(): number {
  const source = read("src/components/items/item-drawer.tsx");
  const idx = source.indexOf('data-tour="item-drawer"');
  expect(idx, "drawer root not found").toBeGreaterThan(-1);
  const z = zIndexes(source.slice(idx, idx + 400));
  expect(z.length, "drawer root has no z-index").toBeGreaterThan(0);
  return z[0];
}

const overlays = [
  "src/components/ui/select.tsx",
  "src/components/ui/popover.tsx",
  "src/components/ui/dropdown-menu.tsx",
  "src/components/ui/tooltip.tsx",
  "src/components/ui/dialog.tsx",
];

describe("overlay layering", () => {
  const drawer = drawerZ();

  it.each(overlays)("%s renders above the item drawer", (file) => {
    const z = zIndexes(read(file));
    expect(z.length, `${file} declares no z-index`).toBeGreaterThan(0);
    for (const value of z) {
      expect(value, `${file} has z-${value}, drawer is z-${drawer}`).toBeGreaterThan(drawer);
    }
  });

  it("toasts stay above overlays", () => {
    const toast = Math.max(...zIndexes(read("src/components/ui/toast.tsx")));
    for (const file of overlays) {
      expect(toast).toBeGreaterThan(Math.max(...zIndexes(read(file))));
    }
  });
});
