import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function source(relativePath: string) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

describe("signed-in chrome performance invariants", () => {
  it("keeps the assistant provider free of the AI SDK", () => {
    const text = source("src/components/assistant/assistant-provider.tsx");
    expect(text).not.toMatch(/from ["']ai["']/);
    expect(text).not.toMatch(/@ai-sdk\/react/);
  });

  it("keeps the root offline banner free of framer-motion", () => {
    const text = source("src/components/shared/offline-indicator.tsx");
    expect(text).not.toMatch(/framer-motion/);
  });

  it("defers signed-in chrome through a client wrapper", () => {
    const layout = source("src/app/(app)/layout.tsx");
    expect(layout).toContain("DeferredAppChrome");
    expect(layout).not.toContain("CommandPalette");
    expect(layout).not.toContain("CommandDock");
    expect(layout).not.toContain("HelpHost");
  });

  it("keeps the help beacon clear of the assistant bubble", () => {
    const help = source("src/components/learn/HelpHost.tsx");
    const assistant = source("src/components/assistant/assistant-bubble.tsx");
    expect(assistant).toContain("fixed bottom-24 right-4");
    expect(help).toContain("lg:right-[4.75rem]");
    expect(help).not.toContain("lg:bottom-24");
  });
});
