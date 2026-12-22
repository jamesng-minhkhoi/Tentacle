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

  ComposeDialog: { motion: "modal" },
  Pill: { motion: "none", why: "Color token transition only." },
  TextButton: { motion: "none", why: "Color token transition only." },

  // Shared components
  FormatCard: { motion: "none", why: "Card link; its remove control fades with a token only." },
  FormatGrid: { motion: "none", why: "Layout grid (deliberately no motion)." },
  FormatPreview: { motion: "none", why: "Static picture of a post." },
  LearnedItem: { motion: "none", why: "Text turns into its own editor in place; moving it would lose the caret spot." },
  LearnedPanel: { motion: "none", why: "Static surface container (deliberately no motion)." },
  LovedPostBox: { motion: "none", why: "Form box; typing must not move it." },
  RemixLayout: { motion: "none", why: "Layout frame (deliberately no motion)." },
  SteerField: { motion: "none", why: "Text field; its button must be there the instant there are words." },
  StepTrail: { motion: "none", why: "Color token transition only." },
  VariantCard: { motion: "none", why: "Selection ring uses a token transition only." },
  VariantRow: { motion: "none", why: "Layout row (deliberately no motion)." },
  VariantsLoading: { motion: "skeleton-reveal" },
  BarList: { motion: "none", why: "Static chart; numbers must not move while being read." },
  Funnel: { motion: "none", why: "Static chart; numbers must not move while being read." },
  Sparkline: { motion: "none", why: "Static chart; numbers must not move while being read." },
  LineChart: { motion: "none", why: "Hover and focus values appear at once, so they keep up with the pointer." },
  HeatGrid: { motion: "none", why: "Hover and focus values appear at once, so they keep up with the pointer." },
  ChartRows: { motion: "none", why: "Layout frame (deliberately no motion)." },
  ChartEmpty: { motion: "none", why: "Layout frame (deliberately no motion)." },
  ChartPanel: { motion: "none", why: "Layout frame (deliberately no motion)." },
  Dashboard: { motion: "none", why: "Layout frame (deliberately no motion)." },
  DashboardRow: { motion: "none", why: "Layout frame (deliberately no motion)." },
  ConnectionCard: { motion: "none", why: "Layout frame (deliberately no motion)." },
  ConnectionList: { motion: "none", why: "Layout frame (deliberately no motion)." },
  ChannelSection: { motion: "none", why: "Layout frame (deliberately no motion)." },
  ChannelRow: { motion: "none", why: "Layout frame (deliberately no motion)." },
  TrendStat: { motion: "number-subtle-change" },
  KeyForm: { motion: "panel-reveal" },
  ChoiceMenu: { motion: "menu-dropdown" },
  RangeMenu: { motion: "menu-dropdown" },
  PostRow: { motion: "none", why: "Static row." },
  ProductRow: { motion: "none", why: "Color token transition only." },
  ProductRows: { motion: "none", why: "Layout list (deliberately no motion)." },
  FormStack: { motion: "none", why: "Form layout (deliberately no motion)." },
  SidebarButton: { motion: "none", why: "Color token transition only." },
  CaptionBox: { motion: "none", why: "Text box; typing must never wait for motion." },
  ComposerField: { motion: "none", why: "Problems must appear the instant they are true." },
  ComposerFooter: { motion: "none", why: "Layout row (deliberately no motion)." },
  MediaStrip: { motion: "none", why: "Pictures reorder at once; controls fade with an opacity token." },
  PostPreview: { motion: "none", why: "Must follow typing without delay." },
  MediaDots: { motion: "none", why: "Static marker." },
  PostGrid: { motion: "none", why: "Layout grid (deliberately no motion)." },
  PostTile: { motion: "none", why: "Static card link." },
  QueueList: { motion: "none", why: "Layout column (deliberately no motion)." },
  QueueDay: { motion: "none", why: "Static list group." },
  QueueRow: { motion: "none", why: "Static card; StatusChip owns the state change." },
  FreeSlot: { motion: "none", why: "Color token transition only." },
  WeekBar: { motion: "none", why: "Layout row (deliberately no motion)." },
  WeekGrid: { motion: "none", why: "Layout grid (deliberately no motion)." },
  WeekDay: { motion: "none", why: "Static column." },
  WeekPost: { motion: "none", why: "Static card link." },
  AssetCard: { motion: "none", why: "Picture link; its menu fades with a color-speed opacity token only." },
  AssetGrid: { motion: "none", why: "Layout grid (deliberately no motion)." },
  FileDrop: { motion: "none", why: "Drop outline must appear the instant a file is over the window." },
  MemoryCard: { motion: "none", why: "Static card." },
  MemoryColumns: { motion: "none", why: "Layout grid (deliberately no motion)." },
  MemoryEntry: { motion: "none", why: "Text turns into its own editor in place; moving it would lose the caret spot." },
  AddPill: { motion: "icon-swap" },
  ChoicePill: { motion: "none", why: "Color token transition only." },
  PostExample: { motion: "none", why: "Static picture of a post." },
  PostExamples: { motion: "none", why: "Layout row (deliberately no motion)." },
  AppShellLoading: { motion: "none", why: "Composes Skeleton, which owns the pulse motion." },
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
