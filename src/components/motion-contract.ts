export type MotionSlug =
  | "menu-dropdown"
  | "modal"
  | "icon-swap"
  | "error-state-shake"
  | "skeleton-reveal"
  | "tabs-sliding"
  | "tooltip"
  | "texts-reveal"
  | "toast"
  | "checkbox-check"
  | "toggle"
  | "text-swap-soft"
  | "text-states-swap"
  | "panel-reveal"
  | "number-subtle-change";

export type MotionContractEntry =
  | { motion: MotionSlug }
  | { motion: "none"; why: string };

/** Every PascalCase export from ui and shared barrels must declare its transition or why it is static. */
export const motionContract = {
  // UI primitives
  ProductAvatar: { motion: "skeleton-reveal" },
  Button: { motion: "icon-swap" },
  IconButton: { motion: "icon-swap" },
  Dialog: { motion: "modal" },
  DialogClose: { motion: "none", why: "Trigger wrapper; Dialog owns open/close motion." },
  Chip: { motion: "none", why: "Static pill primitive; StatusChip owns state-change swap." },
  Panel: { motion: "none", why: "Static surface container (deliberately no motion)." },
  Separator: { motion: "none", why: "Static hairline divider (deliberately no motion)." },
  Skeleton: { motion: "skeleton-reveal" },
  Spinner: { motion: "none", why: "Continuous in-progress spin utility for active loading." },
  Field: { motion: "error-state-shake" },
  Icon: { motion: "none", why: "Static SVG glyph." },
  Input: { motion: "icon-swap" },
  Textarea: { motion: "icon-swap" },
  Container: { motion: "none", why: "Layout primitive (deliberately no motion)." },
  Grid: { motion: "none", why: "Layout primitive (deliberately no motion)." },
  Inline: { motion: "none", why: "Layout primitive (deliberately no motion)." },
  Stack: { motion: "none", why: "Layout primitive (deliberately no motion)." },
  Link: { motion: "none", why: "Inline link seen constantly; underline color token transition only." },
  Menu: { motion: "menu-dropdown" },
  IconSwap: { motion: "icon-swap" },
  Notice: { motion: "panel-reveal" },
  SkeletonReveal: { motion: "skeleton-reveal" },
  TextSwap: { motion: "text-states-swap" },
  Select: { motion: "menu-dropdown" },
  Tabs: { motion: "tabs-sliding" },
  Heading: { motion: "none", why: "Static typography (deliberately no motion)." },
  Text: { motion: "none", why: "Static typography (deliberately no motion)." },
  Toaster: { motion: "toast" },
  Checkbox: { motion: "checkbox-check" },
  Switch: { motion: "toggle" },
  Tooltip: { motion: "tooltip" },
  TooltipProvider: { motion: "none", why: "Context provider for Tooltip timing; Tooltip owns open/close motion." },
  SoftText: { motion: "text-swap-soft" },
  SubtleNumber: { motion: "number-subtle-change" },

  PostThumb: { motion: "none", why: "Static picture of a post." },

  // Shared components
  NavSkeleton: { motion: "none", why: "Composes Skeleton, which owns the pulse motion." },
  Page: { motion: "none", why: "Layout frame (deliberately no motion)." },
  PageBody: { motion: "none", why: "Layout frame (deliberately no motion)." },
  PageLoading: { motion: "none", why: "Composes LoadingState." },
  AppShell: { motion: "none", why: "Persistent navigation shell; inner product skeleton uses SkeletonReveal." },
  ConfirmDialog: { motion: "none", why: "Composes Dialog and Notice, which own open/close motion." },
  List: { motion: "none", why: "List container; loading reveal delegates to SkeletonReveal." },
  ListRow: { motion: "none", why: "List row; loading reveal delegates to SkeletonReveal." },
  PageHeader: { motion: "none", why: "Page header; loading reveal delegates to SkeletonReveal." },
  RootDocument: { motion: "none", why: "Root document HTML/body wrapper." },
  Section: { motion: "none", why: "Section wrapper; loading reveal delegates to SkeletonReveal." },
  Stat: { motion: "number-subtle-change" },
  EmptyState: { motion: "texts-reveal" },
  ErrorState: { motion: "none", why: "Static error alert panel; retry action uses Button." },
  LoadingState: { motion: "none", why: "Composes Skeleton, which owns the pulse motion." },
  StaleNotice: { motion: "panel-reveal" },
  StatusChip: { motion: "text-swap-soft" },
} as const satisfies Record<string, MotionContractEntry>;
