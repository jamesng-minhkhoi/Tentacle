const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const defaultTimingPattern =
  "/(?:^|\\s)(?:duration-(?:\\d+|\\[)|delay-(?:\\d+|\\[)|ease-\\[cubic-bezier|transition-all(?:\\s|$))/";

const hexColorRe = "(?:^|[:\\s,(])#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?=$|[\\s;,)\\]])";
const colorFnRe = "\\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\\s*\\(";
const twColorPrefix = "(?:bg|text|border|outline|ring|fill|stroke|shadow|decoration|accent|caret|divide|from|via|to)";
const twArbitraryColorRe = `(?:^|\\s|!)(?:${twColorPrefix}-\\[(?:#|rgba?\\(|hsla?\\(|oklch\\(|oklab\\(|lab\\(|lch\\(|color[:(])|(?:bg|fill|stroke|accent|caret)-\\[(?!var\\(|url\\()[a-z]+\\]|${twColorPrefix}-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950)\\b)`;

function createDesignTokenSyntax() {
  const rules = [
    { pattern: `/${hexColorRe}/`, message: "Design tokens only: no raw hex colors in components. Add or use a token." },
    { pattern: `/${colorFnRe}/i`, message: "Design tokens only: no rgb/hsl/oklch color functions in components. Add or use a token." },
    { pattern: `/${twArbitraryColorRe}/i`, message: "Design tokens only: no arbitrary or palette color classes. Use semantic token classes." },
  ];
  return rules.flatMap(({ pattern, message }) => [
    { selector: `Literal[value=${pattern}]`, message },
    { selector: `TemplateElement[value.raw=${pattern}]`, message },
  ]);
}

function createTimingSyntax(pattern = defaultTimingPattern) {
  const message =
    "No ad-hoc timing classes or transition-all. Use motion tokens like duration-(--duration-quick) and ease-(--ease-smooth-out).";
  return [
    { selector: `Literal[value=${pattern}]`, message },
    { selector: `TemplateElement[value.raw=${pattern}]`, message },
  ];
}

function createScreenSyntax(layers, dynamicVendorRoots) {
  const rules = [
    {
      selector: "JSXOpeningElement[name.type='JSXIdentifier'][name.name=/^[a-z]/]",
      message: `No raw HTML in screens or features. Use ${layers.primitives.alias} or ${layers.shared.alias}; if nothing fits, add a component there.`,
    },
    {
      selector: "JSXAttribute[name.name=/^(className|class|style)$/]",
      message: "No styling in screens or features. Use a component's props, or add a variant to the component.",
    },
    {
      selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
      message: "No raw HTML injection in screens or features.",
    },
    {
      selector: "CallExpression[callee.name='createElement'], CallExpression[callee.property.name='createElement']",
      message: "No createElement in screens or features: it bypasses the no-raw-HTML rule.",
    },
  ];
  if (dynamicVendorRoots.length > 0) {
    const pkgRegex = `/^(?:${dynamicVendorRoots.map(escapeRegExp).join("|")})(?:\\/|$)/`;
    rules.push({
      selector: `ImportExpression[source.value=${pkgRegex}], CallExpression[callee.name='require']`,
      message: "No dynamic imports of UI or motion vendors, and no require(), in screens or features.",
    });
  }
  return rules;
}

function layerBarrelRegex(layer) {
  const dir = layer.glob.replace(/\/\*\*$/, "").replace(/^[^/]+\//, "");
  const parts = [`^${escapeRegExp(layer.alias)}/`];
  if (dir) parts.push(`/${escapeRegExp(dir)}/`);
  return `(${parts.join("|")})`;
}

function extractVendorRoots(vendorGroups) {
  const roots = new Set();
  for (const entry of vendorGroups) {
    for (const pkg of entry.group) {
      if (pkg.startsWith("!")) continue; // allow-list entries are not vendor roots
      roots.add(pkg.replace(/\/\*$/, ""));
    }
  }
  return [...roots];
}

function buildScreenPatterns({ layers, aliases, vendorPatterns }) {
  const primitivesBarrel = layerBarrelRegex(layers.primitives);
  const sharedBarrel = layerBarrelRegex(layers.shared);
  const patterns = [
    ...vendorPatterns,
    { regex: `(${primitivesBarrel}|${sharedBarrel})`, message: `Import from the barrel: ${layers.primitives.alias} or ${layers.shared.alias}.` },
  ];
  if (aliases.composePackages?.length) {
    patterns.push({ group: aliases.composePackages, message: "Screens don't compose class names. Add a variant to the component." });
  }
  if (aliases.link) patterns.push(aliases.link);
  if (aliases.image) patterns.push(aliases.image);
  if (aliases.stylesheets) patterns.push(aliases.stylesheets);
  if (layers.screens.featureSubpathRegex) {
    patterns.push({ regex: layers.screens.featureSubpathRegex, message: "Import a feature through its index. Inside a feature, use relative paths." });
  }
  return patterns;
}

function buildSharedPatterns({ layers, aliases, vendorPatterns }) {
  const primitivesBarrel = layerBarrelRegex(layers.primitives);
  const patterns = [
    ...vendorPatterns,
    { regex: primitivesBarrel, message: `Import from the barrel: ${layers.primitives.alias}.` },
  ];
  if (aliases.link) patterns.push(aliases.link);
  if (layers.shared.disallowedImports?.length) {
    patterns.push({ group: layers.shared.disallowedImports, message: "Shared components can't depend on features or screens." });
  }
  return patterns;
}

function buildPrimitivesPatterns({ layers, restrictedVendors }) {
  const disallowed = [
    layers.shared.alias,
    `${layers.shared.alias}/*`,
    ...(layers.primitives.disallowedImports ?? []),
    ...(layers.shared.disallowedImports ?? []),
  ];
  return [
    ...restrictedVendors,
    { group: disallowed, message: "Primitives are the bottom layer: they can't import shared, features or screens." },
  ];
}

/**
 * Builds an ESLint flat config array enforcing layered UI architecture, design tokens,
 * and universal React/TypeScript hygiene rules.
 * @param {any} options
 * @returns {import("eslint").Linter.Config[]}
 */
export function createLayeredConfig(options) {
  const {
    projectName,
    files,
    universalFiles = ["**/*.{js,jsx,mjs,ts,tsx}"],
    tsFiles = ["**/*.{ts,tsx,mts,cts}"],
    layers,
    aliases = {},
    vendors = {},
    motion = {},
    thresholds = {},
  } = options;

  const complexity = thresholds.complexity ?? 15;
  const maxLines = thresholds.maxLines ?? 250;
  const designTokenSyntax = createDesignTokenSyntax();
  const timingSyntax = createTimingSyntax(motion.adHocTimingPattern);

  const primitivesOnly = vendors.primitivesOnly ?? [];
  const bannedLibraries = vendors.bannedLibraries ?? [];
  const motionLibraries = vendors.motionLibraries ? [vendors.motionLibraries] : [];
  const allVendorPatterns = [...primitivesOnly, ...bannedLibraries, ...motionLibraries];
  const dynamicRoots = extractVendorRoots([...primitivesOnly, ...motionLibraries]);

  return [
    {
      name: `${projectName}/universal`,
      files: universalFiles,
      rules: {
        eqeqeq: ["error", "always"],
        "no-console": ["error", { allow: ["warn", "error"] }],
        complexity: ["error", complexity],
        "max-lines": ["error", { max: maxLines, skipBlankLines: true, skipComments: true }],
      },
    },
    {
      name: `${projectName}/typescript`,
      files: tsFiles,
      rules: {
        "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports", fixStyle: "inline-type-imports" }],
      },
    },
    {
      name: `${projectName}/${layers.screens.name}`,
      files,
      ignores: [layers.primitives.glob, layers.shared.glob, ...(layers.screens.ignores ?? [])],
      linterOptions: { noInlineConfig: layers.screens.noInlineConfig ?? true },
      rules: {
        "no-restricted-syntax": ["error", ...createScreenSyntax(layers, dynamicRoots), ...designTokenSyntax],
        "no-restricted-imports": ["error", { patterns: buildScreenPatterns({ layers, aliases, vendorPatterns: allVendorPatterns }) }],
      },
    },
    {
      name: `${projectName}/${layers.shared.name}`,
      files: [layers.shared.glob],
      rules: {
        "no-restricted-syntax": ["error", ...timingSyntax, ...designTokenSyntax],
        "no-restricted-imports": ["error", { patterns: buildSharedPatterns({ layers, aliases, vendorPatterns: allVendorPatterns }) }],
      },
    },
    {
      name: `${projectName}/${layers.primitives.name}`,
      files: [layers.primitives.glob],
      rules: {
        "no-restricted-syntax": ["error", ...timingSyntax, ...designTokenSyntax],
        "no-restricted-imports": ["error", { patterns: buildPrimitivesPatterns({ layers, restrictedVendors: [...bannedLibraries, ...motionLibraries] }) }],
      },
    },
  ];
}
