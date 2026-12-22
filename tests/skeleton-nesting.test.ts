import { expect, test } from "bun:test";

// A SkeletonReveal inside an already revealed one (e.g. a Stat in a loaded Section)
// must keep its own state, so state selectors may only target direct children.
test("skeleton reveal state does not leak into nested reveals", async () => {
  const css = await Bun.file(new URL("../src/styles/motion.css", import.meta.url)).text();
  expect(css).not.toMatch(/\.t-skel\.is-(?:revealed|resetting)\s+\.t-skel-/);
  expect(css).toMatch(/\.t-skel\.is-revealed\s*>\s*\.t-skel-content/);
});
