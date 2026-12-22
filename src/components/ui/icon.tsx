/*
 * The same two sets reception.sh uses, both MIT:
 * Radix Icons (15px grid) for interface icons, Phosphor where Radix has no equivalent.
 */
import {
  ArrowLeftIcon, ArrowRightIcon, CalendarIcon, CheckIcon, ChevronDownIcon, CircleIcon, ClockIcon,
  ChatBubbleIcon, CodeIcon, Cross2Icon, DotsHorizontalIcon, ExclamationTriangleIcon, GearIcon, HamburgerMenuIcon, HomeIcon,
  HeartIcon, LoopIcon, PaperPlaneIcon,
  MagnifyingGlassIcon, PauseIcon, Pencil1Icon, PlayIcon, PlusIcon, ReloadIcon, TrashIcon,
} from "@radix-ui/react-icons";
import {
  CheckIcon as CheckBoldIcon, CircleNotchIcon, CurrencyDollarIcon, ExclamationMarkIcon, FolderIcon, SparkleIcon, TrayIcon, TrendUpIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { ComponentProps } from "react";

const FolderOpenIcon = (props: ComponentProps<typeof FolderIcon>) => <FolderIcon weight="duotone" {...props} />;

const Tick = (props: ComponentProps<typeof CheckBoldIcon>) => <CheckBoldIcon weight="bold" {...props} />;
const Exclamation = (props: ComponentProps<typeof ExclamationMarkIcon>) => <ExclamationMarkIcon weight="bold" {...props} />;

const icons = {
  alert: ExclamationTriangleIcon, "arrow-left": ArrowLeftIcon, "arrow-right": ArrowRightIcon,
  calendar: CalendarIcon, check: CheckIcon, "chevron-down": ChevronDownIcon, circle: CircleIcon,
  clock: ClockIcon, code: CodeIcon, dollar: CurrencyDollarIcon, exclamation: Exclamation, tick: Tick, folder: FolderIcon, "folder-open": FolderOpenIcon, home: HomeIcon, menu: HamburgerMenuIcon, inbox: TrayIcon,
  loader: CircleNotchIcon, more: DotsHorizontalIcon, pause: PauseIcon, pencil: Pencil1Icon,
  play: PlayIcon, plus: PlusIcon, retry: ReloadIcon, search: MagnifyingGlassIcon, settings: GearIcon,
  sparkles: SparkleIcon, trash: TrashIcon, growth: TrendUpIcon, close: Cross2Icon,
  heart: HeartIcon, comment: ChatBubbleIcon, repost: LoopIcon, send: PaperPlaneIcon,
};

export type IconName = keyof typeof icons;
export const iconNames = Object.keys(icons) as IconName[];
const sizes = { sm: 14, md: 16, lg: 20 };

/** Decorative by default. Add a new icon to the map above; screens never import an icon package. */
export function Icon({ name, size = "md" }: { name: IconName; size?: keyof typeof sizes }) {
  const Glyph = icons[name];
  return <Glyph aria-hidden width={sizes[size]} height={sizes[size]} />;
}
