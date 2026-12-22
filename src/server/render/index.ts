import "server-only";
import type { MediaItem } from "@/lib/types";
import { saveMedia } from "../media";
import { quoteCardPng, type CardTemplate } from "./quote-card";

export async function renderQuoteCard(text: string, signature: string, template: CardTemplate): Promise<MediaItem> {
  return { ...(await saveMedia(await quoteCardPng(text, signature, template))), alt: text };
}
