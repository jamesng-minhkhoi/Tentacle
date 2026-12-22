import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { motionContract, type MotionContractEntry } from "@/components/motion-contract";

function extractBarrelPascalExports(filePath: string): string[] {
  const source = readFileSync(filePath, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  const names: string[] = [];
  const exportRe = /export\s*\{([^}]*)\}/g;
  for (const match of source.matchAll(exportRe)) {
    const body = match[1];
    for (const rawItem of body.split(",")) {
      const item = rawItem.trim();
      if (!item || /^type\s+/.test(item)) continue;
      const asMatch = item.match(/\bas\s+([A-Za-z0-9_$]+)$/);
      const exported = asMatch ? asMatch[1] : item;
      if (/^[A-Z][A-Za-z0-9]*$/.test(exported)) {
        names.push(exported);
      }
    }
  }
  return names;
}

function listCssFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listCssFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".css")) {
      out.push(full);
    }
  }
  return out;
}

describe("motion contract", () => {
  const uiExports = extractBarrelPascalExports("src/components/ui/index.ts");
  const sharedExports = extractBarrelPascalExports("src/components/shared/index.ts");
  const allExports = new Set([...uiExports, ...sharedExports]);
  const contractKeys = new Set(Object.keys(motionContract));

  test("covers every PascalCase value export in ui and shared barrels", () => {
    const missing = [...allExports].filter((name) => !contractKeys.has(name));
    expect(missing).toEqual([]);
  });

  test("has no stale keys not exported by ui or shared barrels", () => {
    const stale = [...contractKeys].filter((name) => !allExports.has(name));
    expect(stale).toEqual([]);
  });

  test("every 'none' entry provides a non-empty why", () => {
    for (const entry of Object.values(motionContract) as MotionContractEntry[]) {
      if (entry.motion === "none") {
        expect(entry.why.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("CSS motion token enforcement", () => {
  const cssFiles = listCssFiles("src").filter((p) => p.replaceAll("\\", "/") !== "src/styles/motion.css");

  test("no raw cubic-bezier( or raw NNNms in transition/animation declarations outside motion.css", () => {
    const violations: string[] = [];
    const declRe = /(?:transition|animation)(?:-[a-z]+)?\s*:[^;]+;/gi;
    const msRe = /\b\d+(?:\.\d+)?ms\b/gi;

    for (const file of cssFiles) {
      const normalized = file.replaceAll("\\", "/");
      const raw = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

      if (/cubic-bezier\s*\(/i.test(raw)) {
        violations.push(`${normalized}: contains raw cubic-bezier(`);
      }

      for (const declMatch of raw.matchAll(declRe)) {
        const decl = declMatch[0];
        for (const msMatch of decl.matchAll(msRe)) {
          const ms = msMatch[0];
          if (normalized === "src/styles/globals.css" && ms === "0.01ms") continue;
          violations.push(`${normalized}: raw duration "${ms}" in "${decl.trim()}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
