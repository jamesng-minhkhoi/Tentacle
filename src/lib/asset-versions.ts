import { inLanguage, languageName } from "./languages";
import type { Asset, MediaItem } from "./types";

export const noWordsLanguage = "none";

/** Root picture id for any asset. */
export const rootIdOf = (asset: Pick<Asset, "id" | "versionOf">) => asset.versionOf ?? asset.id;

/** The picture itself plus all non-removed versions of it, with the picture itself first. */
export function assetGroup(assets: Asset[], idOrRoot: string): Asset[] {
  const target = assets.find((a) => a.id === idOrRoot);
  if (!target) return [];
  const rootId = rootIdOf(target);
  return assets
    .filter((a) => a.id === rootId || a.versionOf === rootId)
    .sort((a, b) => Number(a.id !== rootId) - Number(b.id !== rootId) || a.createdAt - b.createdAt);
}

/** One entry per picture (root), with all of its versions included. */
export function assetCards(assets: Asset[]): { root: Asset; versions: Asset[] }[] {
  const ids = new Set(assets.map((a) => a.id));
  const roots = assets.filter((a) => !a.versionOf || !ids.has(a.versionOf));
  return roots.map((root) => ({
    root,
    versions: assets
      .filter((a) => a.id === root.id || a.versionOf === root.id)
      .sort((a, b) => Number(a.id !== root.id) - Number(b.id !== root.id) || a.createdAt - b.createdAt),
  }));
}

export type VersionPick = { asset: Asset; root: Asset; matched: boolean; exact: boolean };

/** Picks the best version of a picture for `language`. Never throws; `matched: false` warns and never blocks. */
export function pickAssetVersion(assets: Asset[], idOrFile: string, language: string): VersionPick | null {
  const found = assets.find((a) => a.id === idOrFile || (a.file !== null && a.file === idOrFile));
  if (!found) return null;
  const group = assetGroup(assets, found.id);
  const root = group[0] ?? found;
  const exact = group.find((a) => a.language === language);
  if (exact) return { asset: exact, root, matched: true, exact: true };
  const base = group.find((a) => a.language && a.language !== noWordsLanguage && inLanguage([a.language], language));
  if (base) return { asset: base, root, matched: true, exact: false };
  const universal = group.find((a) => a.language === noWordsLanguage);
  if (universal) return { asset: universal, root, matched: true, exact: false };
  return { asset: found, root, matched: false, exact: false };
}

export const mediaFromAsset = (a: Asset): MediaItem => ({
  file: a.file ?? "", mime: a.mime ?? "", width: a.width ?? 0, height: a.height ?? 0, alt: a.name,
});

export type MissingMedia = { assetId: string; rootId: string; name: string; file: string; usingLanguage: string | null };

/** Swaps asset pictures to the version in `language`. Hand-added files that aren't assets are left alone. */
export function swapMediaForLanguage(media: MediaItem[], assets: Asset[], language: string): { media: MediaItem[]; missing: MissingMedia[] } {
  const missing: MissingMedia[] = [];
  const next = media.map((item) => {
    const picked = pickAssetVersion(assets, item.file, language);
    if (!picked) return item;
    if (!picked.matched) {
      missing.push({ assetId: picked.asset.id, rootId: picked.root.id, name: picked.root.name, file: item.file, usingLanguage: picked.asset.language ?? null });
      return item;
    }
    if (!picked.asset.file || picked.asset.file === item.file) return item;
    return { ...mediaFromAsset(picked.asset), ...(item.alt && { alt: item.alt }) };
  });
  return { media: next, missing };
}

/** "3 of 6 languages", "English only", "No words, fits every language" or "Language not known". */
export function versionSummary(group: Asset[], productLanguages: string[]): string {
  const known = group.map((a) => a.language).filter((l): l is string => Boolean(l));
  if (!known.length) return "Language not known";
  if (known.length === 1 && known[0] === noWordsLanguage) return "No words, fits every language";
  if (known.includes(noWordsLanguage) && productLanguages.every((l) => !known.includes(l))) return "No words, fits every language";
  const covered = productLanguages.filter((l) => known.some((k) => k === noWordsLanguage || inLanguage([k], l)));
  if (group.length === 1 && known[0] !== noWordsLanguage) return `${languageName(known[0])} only`;
  if (productLanguages.length > 1) return `${covered.length} of ${productLanguages.length} languages`;
  return covered.length === 1 ? `${languageName(productLanguages[0])} only` : `${languageName(known[0])} only`;
}
