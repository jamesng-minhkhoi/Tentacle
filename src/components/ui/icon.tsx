/*
 * The same two sets reception.sh uses, both MIT:
 * Radix Icons (15px grid) for interface icons, Phosphor where Radix has no equivalent.
 */
import {
  ArrowLeftIcon, ArrowRightIcon, CalendarIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, CircleIcon, ClockIcon,
  ChatBubbleIcon, CodeIcon, Cross2Icon, DotsHorizontalIcon, ExclamationTriangleIcon, GearIcon, HamburgerMenuIcon, HomeIcon,
  FileTextIcon, GitHubLogoIcon, GlobeIcon, HeartIcon, IdCardIcon, ImageIcon, LayersIcon, Link2Icon, ListBulletIcon, LoopIcon, MobileIcon, PaperPlaneIcon, PersonIcon,
  MagnifyingGlassIcon, PauseIcon, Pencil1Icon, PlayIcon, PlusIcon, ReloadIcon, TrashIcon,
} from "@radix-ui/react-icons";
import {
  ArrowSquareOutIcon, ArticleIcon, ChatsCircleIcon, CopyIcon, FacebookLogoIcon, ListMagnifyingGlassIcon, MapPinIcon, RocketLaunchIcon,
  InfoIcon, ListChecksIcon, TagIcon, UsersThreeIcon, ProhibitIcon, QuotesIcon, TargetIcon, SealCheckIcon, GameControllerIcon, EyeIcon, ArrowsLeftRightIcon, ArrowElbowDownLeftIcon,
  AppStoreLogoIcon, ArrowDownIcon, ArrowUpIcon, BookOpenIcon, CheckIcon as CheckBoldIcon, CircleNotchIcon, CloudIcon, CreditCardIcon, CurrencyDollarIcon, DotsSixVerticalIcon, ExclamationMarkIcon, FolderIcon, GoogleLogoIcon, GooglePlayLogoIcon,
  KeyIcon, LightbulbIcon, LinkedinLogoIcon, LockSimpleIcon, MusicNotesIcon, NotePencilIcon, RedditLogoIcon, ScissorsIcon, SparkleIcon, StackIcon, StorefrontIcon, ThreadsLogoIcon, TranslateIcon, TrayIcon, TrendUpIcon, WarningCircleIcon, XLogoIcon, YoutubeLogoIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { ComponentProps } from "react";

const FolderOpenIcon = (props: ComponentProps<typeof FolderIcon>) => <FolderIcon weight="duotone" {...props} />;

const Tick = (props: ComponentProps<typeof CheckBoldIcon>) => <CheckBoldIcon weight="bold" {...props} />;
const Exclamation = (props: ComponentProps<typeof ExclamationMarkIcon>) => <ExclamationMarkIcon weight="bold" {...props} />;

const icons = {
  "map-pin": MapPinIcon, facebook: FacebookLogoIcon, directory: ListMagnifyingGlassIcon, forum: ChatsCircleIcon, launch: RocketLaunchIcon,
  article: ArticleIcon, external: ArrowSquareOutIcon, copy: CopyIcon,
  info: InfoIcon, checks: ListChecksIcon, tag: TagIcon, people: UsersThreeIcon, prohibit: ProhibitIcon, quotes: QuotesIcon,
  target: TargetIcon, proof: SealCheckIcon, game: GameControllerIcon, eye: EyeIcon, move: ArrowsLeftRightIcon, enter: ArrowElbowDownLeftIcon,
  alert: ExclamationTriangleIcon, "arrow-left": ArrowLeftIcon, "arrow-right": ArrowRightIcon,
  "arrow-up": ArrowUpIcon, "arrow-down": ArrowDownIcon, drag: DotsSixVerticalIcon, lock: LockSimpleIcon, music: MusicNotesIcon, split: ScissorsIcon, tip: LightbulbIcon, warning: WarningCircleIcon,
  calendar: CalendarIcon, check: CheckIcon, "chevron-down": ChevronDownIcon, "chevron-right": ChevronRightIcon, circle: CircleIcon,
  clock: ClockIcon, code: CodeIcon, dollar: CurrencyDollarIcon, exclamation: Exclamation, tick: Tick, folder: FolderIcon, "folder-open": FolderOpenIcon, home: HomeIcon, menu: HamburgerMenuIcon, inbox: TrayIcon,
  loader: CircleNotchIcon, more: DotsHorizontalIcon, pause: PauseIcon, pencil: Pencil1Icon,
  play: PlayIcon, plus: PlusIcon, retry: ReloadIcon, search: MagnifyingGlassIcon, settings: GearIcon,
  sparkles: SparkleIcon, trash: TrashIcon, growth: TrendUpIcon, close: Cross2Icon,
  heart: HeartIcon, comment: ChatBubbleIcon, repost: LoopIcon, send: PaperPlaneIcon, language: TranslateIcon,
  posts: NotePencilIcon, globe: GlobeIcon, phone: MobileIcon, name: IdCardIcon, account: PersonIcon, link: Link2Icon, key: KeyIcon, card: CreditCardIcon,
  formats: LayersIcon, draft: FileTextIcon, book: BookOpenIcon, image: ImageIcon, queue: ListBulletIcon,
  // Other companies, in one neutral tint like every other icon.
  "app-store": AppStoreLogoIcon, buffer: StackIcon, cloudflare: CloudIcon, github: GitHubLogoIcon, google: GoogleLogoIcon, "google-play": GooglePlayLogoIcon,
  youtube: YoutubeLogoIcon, linkedin: LinkedinLogoIcon, polar: StorefrontIcon, reddit: RedditLogoIcon, threads: ThreadsLogoIcon, x: XLogoIcon,
};

export type IconName = keyof typeof icons;
export const iconNames = Object.keys(icons) as IconName[];
const sizes = { sm: 14, md: 16, notice: 18, video: 44, lg: 20 };

/** Decorative by default. Add a new icon to the map above; screens never import an icon package. */
export function Icon({ name, size = "md" }: { name: IconName; size?: keyof typeof sizes }) {
  const Glyph = icons[name];
  return <Glyph aria-hidden width={sizes[size]} height={sizes[size]} />;
}
