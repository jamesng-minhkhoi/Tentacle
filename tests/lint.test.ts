import { describe, expect, test } from "bun:test";
import { ESLint } from "eslint";
import nextTs from "eslint-config-next/typescript";
import tentacleConfig from "../eslint.config.mjs";
import { createLayeredConfig } from "../eslint.layers.mjs";

const tentacleEslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: tentacleConfig,
});

async function lintRuleIds(eslint: ESLint, code: string, filePath: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((m) => m.ruleId);
}

const acmeConfig = createLayeredConfig({
  projectName: "acme",
  files: ["packages/web/**/*.{ts,tsx}"],
  layers: {
    primitives: { name: "atoms", glob: "packages/web/atoms/**", alias: "@acme/atoms" },
    shared: {
      name: "molecules",
      glob: "packages/web/molecules/**",
      alias: "@acme/molecules",
      disallowedImports: ["@acme/pages/*", "@acme/widgets/*"],
    },
    screens: { name: "pages", noInlineConfig: true, featureSubpathRegex: "^@acme/widgets/[^/]+/" },
  },
  aliases: {
    composePackages: ["clsx"],
    link: { group: ["acme-router"], message: "Use @acme/atoms Link." },
  },
  vendors: {
    primitivesOnly: [{ group: ["feather-icons"], message: "Atoms only." }],
    bannedLibraries: [{ group: ["antd"], message: "No antd." }],
    motionLibraries: { group: ["gsap"], message: "No gsap." },
  },
  thresholds: { complexity: 4, maxLines: 12 },
});

const acmeEslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [...nextTs, ...acmeConfig],
});

describe("universal React/TypeScript rules", () => {
  test("design tokens only: allows semantic token classes and font sizes, rejects hex/rgb/palette", async () => {
    const passing = `export function Badge() { return <span className="bg-canvas text-primary shadow-[var(--shadow-hairline)] !text-[40px]">Ok</span>; }`;
    expect(await lintRuleIds(tentacleEslint, passing, "src/components/ui/badge.tsx")).toEqual([]);

    const hex = `export function Bad() { return <span className="bg-[#ff4b2b]">No</span>; }`;
    const rgb = `export function Bad() { return <span className="text-[rgb(255,0,0)]">No</span>; }`;
    const palette = `export function Bad() { return <span className="bg-red-500">No</span>; }`;

    expect(await lintRuleIds(tentacleEslint, hex, "src/components/ui/bad.tsx")).toContain("no-restricted-syntax");
    expect(await lintRuleIds(tentacleEslint, rgb, "src/components/shared/bad.tsx")).toContain("no-restricted-syntax");
    expect(await lintRuleIds(tentacleEslint, palette, "src/components/ui/bad.tsx")).toContain("no-restricted-syntax");
  });

  test("consistent-type-imports: passes with import type, fails on value import of type", async () => {
    const passing = `import type { ReactNode } from "react";\nexport function Box({ children }: { children: ReactNode }) { return <div>{children}</div>; }`;
    const failing = `import { ReactNode } from "react";\nexport function Box({ children }: { children: ReactNode }) { return <div>{children}</div>; }`;

    expect(await lintRuleIds(tentacleEslint, passing, "src/components/ui/box.tsx")).toEqual([]);
    expect(await lintRuleIds(tentacleEslint, failing, "src/components/ui/box.tsx")).toContain("@typescript-eslint/consistent-type-imports");
  });

  test("eqeqeq: passes with ===, fails with ==", async () => {
    const passing = `export function same(a: number, b: number) { return a === b; }`;
    const failing = `export function same(a: number, b: number) { return a == b; }`;

    expect(await lintRuleIds(tentacleEslint, passing, "src/lib/eq.ts")).toEqual([]);
    expect(await lintRuleIds(tentacleEslint, failing, "src/lib/eq.ts")).toContain("eqeqeq");
  });

  test("no-console: allows console.warn, rejects console.log", async () => {
    const passing = `export function warnUser() { console.warn("careful"); }`;
    const failing = `export function debugUser() { console.log("debug"); }`;

    expect(await lintRuleIds(tentacleEslint, passing, "src/lib/log.ts")).toEqual([]);
    expect(await lintRuleIds(tentacleEslint, failing, "src/lib/log.ts")).toContain("no-console");
  });

  test("complexity ceiling: passes simple function, rejects overly complex function", async () => {
    const passing = `export function grade(n: number) { return n > 5 ? "high" : "low"; }`;
    const branches = Array.from({ length: 16 }, (_, i) => `if (n === ${i}) return ${i};`).join("\n  ");
    const failing = `export function heavy(n: number) {\n  ${branches}\n  return -1;\n}`;

    expect(await lintRuleIds(tentacleEslint, passing, "src/lib/grade.ts")).toEqual([]);
    expect(await lintRuleIds(tentacleEslint, failing, "src/lib/heavy.ts")).toContain("complexity");
  });

  test("file-size ceiling: passes small file, rejects file exceeding maxLines", async () => {
    const passing = `export const ok = 1;`;
    const lines = Array.from({ length: 255 }, (_, i) => `export const v${i} = ${i};`).join("\n");

    expect(await lintRuleIds(tentacleEslint, passing, "src/lib/small.ts")).toEqual([]);
    expect(await lintRuleIds(tentacleEslint, lines, "src/lib/huge.ts")).toContain("max-lines");
  });
});

describe("reusable createLayeredConfig with alternate project layout", () => {
  test("enforces custom layer paths, aliases, vendors, and thresholds without Tentacle assumptions", async () => {
    const validAtom = `import { Feather } from "feather-icons";\nexport function Atom() { return <Feather />; }`;
    const validMolecule = `import { Atom } from "@acme/atoms";\nexport function Card() { return <Atom />; }`;
    const validPage = `import { Card } from "@acme/molecules";\nexport function Home() { return <Card />; }`;

    expect(await lintRuleIds(acmeEslint, validAtom, "packages/web/atoms/atom.tsx")).toEqual([]);
    expect(await lintRuleIds(acmeEslint, validMolecule, "packages/web/molecules/card.tsx")).toEqual([]);
    expect(await lintRuleIds(acmeEslint, validPage, "packages/web/pages/home.tsx")).toEqual([]);

    const atomImportsMolecule = `import { Card } from "@acme/molecules";\nexport function Bad() { return <Card />; }`;
    const moleculeImportsPage = `import { Home } from "@acme/pages/home";\nexport function Bad() { return <Home />; }`;
    const pageDeepImportsAtom = `import { Atom } from "@acme/atoms/atom";\nexport function Bad() { return <Atom />; }`;
    const pageUsesVendor = `import { Feather } from "feather-icons";\nexport function Bad() { return <Feather />; }`;
    const pageUsesHtml = `import { Card } from "@acme/molecules";\nexport function Bad() { return <div><Card /></div>; }`;
    const atomUsesHex = `export const badColor = "#123456";`;
    const tooComplex = `export function f(n: number) { if (n === 1) return 1; if (n === 2) return 2; if (n === 3) return 3; if (n === 4) return 4; return 0; }`;
    const tooLong = Array.from({ length: 14 }, (_, i) => `export const x${i} = ${i};`).join("\n");

    expect(await lintRuleIds(acmeEslint, atomImportsMolecule, "packages/web/atoms/bad.tsx")).toContain("no-restricted-imports");
    expect(await lintRuleIds(acmeEslint, moleculeImportsPage, "packages/web/molecules/bad.tsx")).toContain("no-restricted-imports");
    expect(await lintRuleIds(acmeEslint, pageDeepImportsAtom, "packages/web/pages/bad.tsx")).toContain("no-restricted-imports");
    expect(await lintRuleIds(acmeEslint, pageUsesVendor, "packages/web/pages/bad.tsx")).toContain("no-restricted-imports");
    expect(await lintRuleIds(acmeEslint, pageUsesHtml, "packages/web/pages/bad.tsx")).toContain("no-restricted-syntax");
    expect(await lintRuleIds(acmeEslint, atomUsesHex, "packages/web/atoms/bad.ts")).toContain("no-restricted-syntax");
    expect(await lintRuleIds(acmeEslint, tooComplex, "packages/web/atoms/complex.ts")).toContain("complexity");
    expect(await lintRuleIds(acmeEslint, tooLong, "packages/web/atoms/long.ts")).toContain("max-lines");
  });
});
