import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { createLayeredConfig } from "./eslint.layers.mjs";

const tentacleLayers = createLayeredConfig({
  projectName: "tentacle",
  files: ["src/**/*.{js,jsx,mjs,ts,tsx}"],
  layers: {
    primitives: {
      name: "primitives",
      glob: "src/components/ui/**",
      alias: "@/components/ui",
      disallowedImports: ["../shared", "../shared/*"],
    },
    shared: {
      name: "shared",
      glob: "src/components/shared/**",
      alias: "@/components/shared",
      disallowedImports: ["@/features/*", "@/app/*"],
    },
    screens: {
      name: "screens-and-features",
      noInlineConfig: true,
      // Post templates are pictures, not screens: next/og needs raw tags and inline styles.
      ignores: ["src/server/render/**"],
      featureSubpathRegex: "^@/features/[^/]+/",
    },
  },
  aliases: {
    composePackages: ["clsx", "tailwind-merge"],
    link: { group: ["next/link"], message: "Use Link or Button href from @/components/ui." },
    image: { group: ["next/image", "next/legacy/image"], message: "Add or use an image primitive in @/components/ui." },
    stylesheets: { group: ["*.css", "*.scss", "*.sass", "*.less"], message: "No stylesheets in screens or features. Styles live in the components and tokens." },
  },
  vendors: {
    primitivesOnly: [
      {
        group: ["radix-ui", "radix-ui/*", "@radix-ui/*", "lucide-react", "lucide-react/*", "@phosphor-icons/*", "sonner", "class-variance-authority"],
        message: "Only src/components/ui may import this. Use or add a primitive in @/components/ui.",
      },
    ],
    bannedLibraries: [
      {
        group: ["@headlessui/*", "@mui/*", "@chakra-ui/*", "@mantine/*", "antd", "react-icons", "react-icons/*", "!@radix-ui/react-icons"],
        message: "Tentacle has one component library: @/components/ui.",
      },
    ],
    motionLibraries: {
      group: ["framer-motion", "framer-motion/*", "motion", "motion/*", "gsap", "gsap/*", "!./motion", "!../motion"],
      message: "No external motion libraries. Use CSS tokens and primitives in src/styles/motion.css.",
    },
  },
});

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
  ...tentacleLayers,
]);
