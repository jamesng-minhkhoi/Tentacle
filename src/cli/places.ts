import { placeMeta, suits, type Place } from "@/lib/places";
import { UserError } from "@/server/action";
import { findPlaces, getPlace, getUse, listUses, productFits } from "@/server/db/places";
import { saveUseField, setUse, writePost } from "@/server/place-use";
import { asText, need, type Command } from "./command";
import { findProduct, readWords } from "./find";
import { lines } from "./show";

const everything = { view: "best", kind: null, region: null, cost: null } as const;

async function findPlace(value: string): Promise<Place> {
  const exact = await getPlace(value);
  if (exact) return exact;
  const { places, matches } = await findPlaces({ ...everything, q: value }, 6);
  const named = places.filter((p) => p.name.toLowerCase() === value.toLowerCase());
  if (named.length === 1) return named[0];
  if (matches === 1) return places[0];
  if (!matches) throw new UserError(`No place matches “${value}”.`);
  throw new UserError(`“${value}” matches ${matches} places. Use an ID, like ${places.map((p) => p.id).join(", ")}.`);
}

const stateText = { todo: "To do", later: "Later", posted: "Posted" };

const list: Command = {
  usage: "places <product> [--find <words>] [--all]", about: "Where to promote a product. These are posted by hand", options: { find: { type: "string" }, all: { type: "boolean" } },
  async run([name], values) {
    const product = await findProduct(name);
    const [found, uses, fits] = await Promise.all([findPlaces({ ...everything, q: asText(values.find) ?? "" }, 5000), listUses(), productFits()]);
    const mine = new Map(uses.filter((u) => u.productId === product.id).map((u) => [u.placeId, u]));
    const fitting = found.places.filter((p) => mine.has(p.id) || suits(p, fits.get(product.id) ?? []));
    const shown = values.all === true ? fitting : fitting.slice(0, 20);
    const data = shown.map((p) => ({ ...p, use: mine.get(p.id) ?? null }));
    const row = (p: (typeof data)[number]) => lines(`${p.id}  ${p.name}${p.use ? `  [${stateText[p.use.state]}${p.use.text ? ", has a draft" : ""}]` : ""}`, `    ${placeMeta(p)}  ${p.url}`);
    const more = fitting.length - shown.length;
    return { data: { matches: fitting.length, places: data }, text: lines(data.map(row).join("\n") || "No place matches.", more > 0 && `${more} more. Narrow it with --find, or add --all.`) };
  },
};

const draft: Command = {
  usage: "places draft <product> <place> [--text <words> | --file <path or ->] [--replace]", about: "Write a post for one place, to copy and post by hand",
  options: { text: { type: "string" }, file: { type: "string" }, replace: { type: "boolean" } },
  async run([name, where], values) {
    const product = await findProduct(name);
    const place = await findPlace(need(where, "a place", draft));
    const before = (await getUse(place.id, product.id))?.text ?? null;
    if (before && values.replace !== true) throw new UserError(`${place.name} already has a draft. Show it to the owner first. --replace writes over it. It says:\n${before}`);
    const own = await readWords(asText(values.text), asText(values.file));
    if (own !== null) await saveUseField(place.id, product.id, "text", need(own, "the words", draft));
    const text = own === null ? await writePost(place.id, product.id) : own.trim();
    return { data: { place: place.id, url: place.submitUrl ?? place.url, rules: place.rules, text, before }, text: lines(`For ${place.name}: ${place.submitUrl ?? place.url}`, place.rules && `Rules: ${place.rules}`, "", text, before && `\nIt used to say:\n${before}`) };
  },
};

const posted: Command = {
  usage: "places posted <product> <place> [--link <url>] [--undo]", about: "Record that a post went up at a place", options: { link: { type: "string" }, undo: { type: "boolean" } },
  async run([name, where], values) {
    const product = await findProduct(name);
    const place = await findPlace(need(where, "a place", posted));
    const link = asText(values.link);
    // The link is checked before anything is marked.
    if (link !== undefined) await saveUseField(place.id, product.id, "link", link);
    const state = values.undo === true ? "todo" : "posted";
    await setUse(place.id, product.id, state);
    return { data: { place: place.id, state }, text: state === "posted" ? `${place.name} is marked as posted.` : `${place.name} is back on your list.` };
  },
};

export const placeCommands = { places: list, "places draft": draft, "places posted": posted };
