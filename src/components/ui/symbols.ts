import {
  BookOpenIcon, BriefcaseIcon, CameraIcon, ChatCircleIcon, FileTextIcon, GameControllerIcon, GlobeIcon, HouseIcon, LeafIcon, LightningIcon, MusicNotesIcon,
  PawPrintIcon, RocketIcon, SnowflakeIcon, StorefrontIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { SymbolId } from "@/lib/product-icon";

/** The drawing behind each symbol a product can wear. Also used when a picture is drawn on the server. */
export const symbolGlyphs: Record<SymbolId, typeof PawPrintIcon> = {
  paw: PawPrintIcon, game: GameControllerIcon, briefcase: BriefcaseIcon, document: FileTextIcon, globe: GlobeIcon, snowflake: SnowflakeIcon, rocket: RocketIcon, shop: StorefrontIcon,
  camera: CameraIcon, music: MusicNotesIcon, book: BookOpenIcon, house: HouseIcon, leaf: LeafIcon, lightning: LightningIcon, chat: ChatCircleIcon,
};
