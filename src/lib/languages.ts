/** Languages are BCP 47 codes: "en", "vi", "pt-BR". Any valid one works. This list is only what the picker offers first. */
export const commonLanguages = [
  "en", "vi", "es", "fr", "ja", "zh-Hans", "zh-Hant", "de", "pt-BR", "pt-PT", "it", "ko", "th", "id", "ms", "fil", "hi", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "ur",
  "ar", "he", "fa", "tr", "ru", "uk", "pl", "cs", "sk", "hu", "ro", "bg", "el", "sr", "hr", "sl", "nl", "sv", "nb", "da", "fi", "is", "et", "lv", "lt", "ca", "eu", "gl", "af",
  "sw", "am", "km", "lo", "my", "ne", "si", "mn", "kk", "uz", "ka", "hy", "az",
];

export const defaultLanguage = "en";

/** The tidy form of a code, or null when it isn't a real language. */
export function languageCode(value: unknown): string | null {
  if (typeof value !== "string" || !/^[a-z]{2,3}(-[a-z0-9]{2,8}){0,2}$/i.test(value.trim())) return null;
  try {
    const code = Intl.getCanonicalLocales(value.trim())[0];
    return new Intl.DisplayNames("en", { type: "language", fallback: "none" }).of(code) ? code : null;
  } catch {
    return null;
  }
}

const nameIn = (code: string, locale: string) => {
  try { return new Intl.DisplayNames(locale, { type: "language", languageDisplay: "dialect" }).of(code) ?? code; } catch { return code; }
};

/** "Vietnamese" */
export const languageName = (code: string) => nameIn(code, "en");
/** "Tiếng Việt" */
/** Some languages write their own name in lowercase; in a list it starts with a capital. */
export function ownLanguageName(code: string): string {
  const [first = "", ...rest] = nameIn(code, code);
  return first.toLocaleUpperCase(code) + rest.join("");
}

/** "Vietnamese (Tiếng Việt)" or "English" when both names are the same. */
export function languageLabel(code: string): string {
  const [en, own] = [languageName(code), ownLanguageName(code)];
  return en.toLowerCase() === own.toLowerCase() ? en : `${en} (${own})`;
}

/** No label means every language. "pt" also covers "pt-BR", but "pt-BR" doesn't cover "pt-PT". */
export function inLanguage(labels: string[] | null | undefined, language: string): boolean {
  return !labels?.length || labels.some((label) => language === label || language.startsWith(`${label}-`));
}

/** A product with no saved languages has English. */
export const productLanguages = (product: { languages?: string[] | null }): string[] =>
  product.languages?.length ? product.languages : [defaultLanguage];

/** The last used language if it is still on the product's list, otherwise the first one. */
export function activeLanguage(product: { languages?: string[] | null; language?: string | null }): string {
  const list = productLanguages(product);
  return product.language && list.includes(product.language) ? product.language : list[0];
}

const usualZones: Record<string, string> = {
  en: "America/New_York", "en-US": "America/New_York", "en-GB": "Europe/London", "en-AU": "Australia/Sydney", "en-CA": "America/Toronto",
  vi: "Asia/Ho_Chi_Minh", es: "Europe/Madrid", "es-MX": "America/Mexico_City", "es-AR": "America/Argentina/Buenos_Aires",
  fr: "Europe/Paris", "fr-CA": "America/Toronto", ja: "Asia/Tokyo", zh: "Asia/Shanghai", "zh-Hans": "Asia/Shanghai", "zh-Hant": "Asia/Taipei",
  de: "Europe/Berlin", pt: "Europe/Lisbon", "pt-BR": "America/Sao_Paulo", "pt-PT": "Europe/Lisbon",
  it: "Europe/Rome", ko: "Asia/Seoul", th: "Asia/Bangkok", id: "Asia/Jakarta", ms: "Asia/Kuala_Lumpur", fil: "Asia/Manila",
  hi: "Asia/Kolkata", bn: "Asia/Dhaka", ta: "Asia/Kolkata", te: "Asia/Kolkata", mr: "Asia/Kolkata", gu: "Asia/Kolkata",
  kn: "Asia/Kolkata", ml: "Asia/Kolkata", pa: "Asia/Kolkata", ur: "Asia/Karachi",
  ar: "Asia/Riyadh", he: "Asia/Jerusalem", fa: "Asia/Tehran", tr: "Europe/Istanbul",
  ru: "Europe/Moscow", uk: "Europe/Kyiv", pl: "Europe/Warsaw", cs: "Europe/Prague", sk: "Europe/Bratislava",
  hu: "Europe/Budapest", ro: "Europe/Bucharest", bg: "Europe/Sofia", el: "Europe/Athens", sr: "Europe/Belgrade",
  hr: "Europe/Zagreb", sl: "Europe/Ljubljana", nl: "Europe/Amsterdam", sv: "Europe/Stockholm", nb: "Europe/Oslo",
  da: "Europe/Copenhagen", fi: "Europe/Helsinki", is: "Atlantic/Reykjavik", et: "Europe/Tallinn", lv: "Europe/Riga",
  lt: "Europe/Vilnius", ca: "Europe/Madrid", eu: "Europe/Madrid", gl: "Europe/Madrid", af: "Africa/Johannesburg",
  sw: "Africa/Nairobi", am: "Africa/Addis_Ababa", km: "Asia/Phnom_Penh", lo: "Asia/Vientiane", my: "Asia/Yangon",
  ne: "Asia/Kathmandu", si: "Asia/Colombo", mn: "Asia/Ulaanbaatar", kk: "Asia/Almaty", uz: "Asia/Tashkent",
  ka: "Asia/Tbilisi", hy: "Asia/Yerevan", az: "Asia/Baku",
};

/** The usual IANA time zone of a language's readers. Falls back to the base language, then UTC. */
export function readerZone(code: string): string {
  const tidy = languageCode(code) ?? code;
  return usualZones[tidy] ?? usualZones[tidy.split("-")[0]] ?? "UTC";
}

const scriptRules: [RegExp, string][] = [
  [/[\u3040-\u309f\u30a0-\u30ff]/, "ja"],
  [/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/, "ko"],
  [/[\u0e00-\u0e7f]/, "th"],
  [/[\u0e80-\u0eff]/, "lo"],
  [/[\u1780-\u17ff]/, "km"],
  [/[\u1000-\u109f]/, "my"],
  [/[\u0590-\u05ff]/, "he"],
  [/[\u0370-\u03ff]/, "el"],
  [/[\u10a0-\u10ff]/, "ka"],
  [/[\u0530-\u058f]/, "hy"],
  [/[\u1200-\u137f]/, "am"],
  [/[\u0b80-\u0bff]/, "ta"],
  [/[\u0c00-\u0c7f]/, "te"],
  [/[\u0d00-\u0d7f]/, "ml"],
  [/[\u0c80-\u0cff]/, "kn"],
  [/[\u0a80-\u0aff]/, "gu"],
  [/[\u0a00-\u0a7f]/, "pa"],
  [/[\u0d80-\u0dff]/, "si"],
  // Unambiguous Vietnamese letters (excludes bare â, ê, ô shared with French/Portuguese).
  [/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, "vi"],
];

/** Returns a BCP 47 code only when the letters prove it. Anything ambiguous stays null: never guess. */
export function languageOf(text: string): string | null {
  const clean = text.normalize("NFC").replace(/https?:\/\/\S+/g, " ");
  for (const [pattern, code] of scriptRules) if (pattern.test(clean)) return code;
  return null;
}
