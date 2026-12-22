import { describe, expect, test } from "bun:test";
import { ESLint } from "eslint";

const eslint = new ESLint();
const feature = "src/features/example/index.tsx";

async function errors(code: string, filePath = feature) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages
    .filter((m) => m.ruleId === "no-restricted-syntax" || m.ruleId === "no-restricted-imports" || m.fatal)
    .map((m) => m.message);
}
const jsx = (body: string) => `export function X() { return ${body}; }`;
const imp = (from: string) => `import * as m from "${from}";\nexport const x = m;`;

describe("screens and features must use our components", () => {
  const bad: [string, string, RegExp][] = [
    ["raw div", jsx("<div />"), /No raw HTML/],
    ["raw button", jsx("<button>hi</button>"), /No raw HTML/],
    ["className", `import { Text } from "@/components/ui";\n${jsx('<Text className="p-4">a</Text>')}`, /No styling/],
    ["style", `import { Text } from "@/components/ui";\n${jsx("<Text style={{}}>a</Text>")}`, /No styling/],
    ["createElement", `import { createElement } from "react";\nexport const x = createElement("div");`, /createElement/],
    ["radix", imp("radix-ui"), /Only src\/components\/ui/],
    ["lucide", imp("lucide-react"), /Only src\/components\/ui/],
    ["phosphor", imp("@phosphor-icons/react"), /Only src\/components\/ui/],
    ["radix icons", imp("@radix-ui/react-icons"), /Only src\/components\/ui/],
    ["sonner", imp("sonner"), /Only src\/components\/ui/],
    ["another UI library", imp("@mui/material"), /one component library/],
    ["clsx", imp("clsx"), /compose class names/],
    ["next/link", imp("next/link"), /Use Link/],
    ["next/image", imp("next/image"), /image primitive/],
    ["css", imp("./x.css"), /No stylesheets/],
    ["deep ui import", imp("@/components/ui/button"), /barrel/],
    ["relative ui import", imp("../../components/ui/button"), /barrel/],
    ["another feature's internals", imp("@/features/other/internal"), /through its index/],
    ["dynamic vendor import", `export const x = () => import("lucide-react");`, /dynamic imports/],
  ];
  for (const [name, code, message] of bad) {
    test(`blocks ${name}`, async () => {
      expect((await errors(code)).join("\n")).toMatch(message);
    });
  }

  test("applies to app/ too", async () => {
    expect(await errors(jsx("<div />"), "src/app/x/page.tsx")).not.toEqual([]);
  });
  test("applies to folders that don't exist yet", async () => {
    expect(await errors(jsx("<div />"), "src/widgets/x.tsx")).not.toEqual([]);
  });
  test("cannot be switched off with eslint-disable", async () => {
    expect(await errors(`/* eslint-disable */\n${jsx("<div />")}`)).not.toEqual([]);
  });
  test("allows a screen built from ui + shared", async () => {
    expect(await errors(`import { PageHeader } from "@/components/shared";\nimport { Button } from "@/components/ui";\n${jsx('<PageHeader title="a" actions={<Button>ok</Button>} />')}`)).toEqual([]);
  });
});

describe("layers", () => {
  const shared = "src/components/shared/x.tsx";
  const ui = "src/components/ui/x.tsx";
  test("shared may write markup", async () => expect(await errors(jsx('<div className="p-4" />'), shared)).toEqual([]));
  test("shared may not import radix", async () => expect(await errors(imp("radix-ui"), shared)).not.toEqual([]));
  test("shared may not import features", async () => expect(await errors(imp("@/features/a"), shared)).not.toEqual([]));
  test("ui may import radix", async () => expect(await errors(imp("radix-ui"), ui)).toEqual([]));
  test("ui may not import shared", async () => expect(await errors(imp("@/components/shared"), ui)).not.toEqual([]));
});

describe("motion enforcement", () => {
  const ui = "src/components/ui/x.tsx";
  const shared = "src/components/shared/x.tsx";

  const badTiming: [string, string][] = [
    ["duration-<number>", jsx('<div className="duration-150" />')],
    ["duration-[<raw>]", jsx('<div className="duration-[250ms]" />')],
    ["delay-<number>", jsx('<div className="delay-150" />')],
    ["ease-[cubic-bezier]", jsx('<div className="ease-[cubic-bezier(0.22,1,0.36,1)]" />')],
    ["transition-all", jsx('<div className="transition-all" />')],
    ["template literal timing", "export function X({ extra }: { extra: string }) { return <div className={`px-2 duration-150 ${extra}`} />; }"],
  ];

  for (const [name, code] of badTiming) {
    test(`blocks ${name} in ui`, async () => {
      expect(await errors(code, ui)).not.toEqual([]);
    });
    test(`blocks ${name} in shared`, async () => {
      expect(await errors(code, shared)).not.toEqual([]);
    });
  }

  test("allows token-based timing in ui and shared", async () => {
    const good = jsx('<div className="transition-colors duration-(--duration-quick) ease-(--ease-smooth-out)" />');
    expect(await errors(good, ui)).toEqual([]);
    expect(await errors(good, shared)).toEqual([]);
  });

  for (const pkg of ["framer-motion", "motion", "motion/react", "gsap"]) {
    test(`blocks ${pkg} across all layers`, async () => {
      expect(await errors(imp(pkg), feature)).not.toEqual([]);
      expect(await errors(imp(pkg), shared)).not.toEqual([]);
      expect(await errors(imp(pkg), ui)).not.toEqual([]);
    });
  }
});
