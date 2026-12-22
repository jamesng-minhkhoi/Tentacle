/** Pure helpers that read a page and robots.txt the way an AI crawler does. */

const bots = [
  { name: "ChatGPT", agents: ["oai-searchbot", "gptbot"] }, { name: "Claude", agents: ["claude-searchbot", "claudebot"] },
  { name: "Perplexity", agents: ["perplexitybot"] }, { name: "Google", agents: ["googlebot"] },
];
export const botNames = bots.map((b) => b.name);

type Group = { agents: string[]; rules: { allow: boolean; path: string }[] };

function groups(robots: string): Group[] {
  const list: Group[] = [];
  let open = false;
  for (const line of robots.split(/\r?\n/)) {
    const [, field, value] = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line) ?? [];
    if (!field) continue;
    if (field.toLowerCase() === "user-agent") {
      if (!open) list.push({ agents: [], rules: [] });
      list.at(-1)!.agents.push(value.trim().toLowerCase());
      open = true;
    } else {
      open = false;
      if (value.trim()) list.at(-1)?.rules.push({ allow: field.toLowerCase() === "allow", path: value.trim() });
    }
  }
  return list;
}

/** Whether robots.txt keeps this crawler away from the whole site. A group naming it wins over the one for everyone. */
function shutOut(list: Group[], agent: string) {
  const named = list.filter((g) => g.agents.includes(agent));
  const rules = (named.length ? named : list.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules).filter((r) => ["/", "/*"].includes(r.path));
  return rules.some((r) => !r.allow) && !rules.some((r) => r.allow);
}

export const blockedBots = (robots: string) => {
  const list = groups(robots);
  return bots.filter((b) => b.agents.some((a) => shutOut(list, a))).map((b) => b.name);
};

/** Adds a rule that lets the blocked assistants in and leaves every other line alone. */
export function letIn(robots: string, names: string[]) {
  const agents = bots.filter((b) => names.includes(b.name)).flatMap((b) => b.agents);
  const kept: string[] = [];
  for (const block of robots.split(/\n(?=\s*user-agent\s*:)/i)) {
    const named = [...block.matchAll(/^\s*user-agent\s*:\s*(\S+)/gim)].map((m) => m[1].toLowerCase());
    if (!named.length || !named.every((a) => agents.includes(a))) kept.push(block.trimEnd());
  }
  const everyone = groups(robots).find((g) => g.agents.includes("*"))?.rules.filter((r) => !r.allow && !["/", "/*"].includes(r.path)) ?? [];
  const added = [...agents.map((a) => `User-agent: ${a}`), "Allow: /", ...everyone.map((r) => `Disallow: ${r.path}`)].join("\n");
  return `${added}\n\n${kept.join("\n").trim()}\n`;
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—" };
const decode = (value: string) => value.replace(/&(#x?[\da-f]+|\w+);/gi, (whole, code: string) => {
  if (!code.startsWith("#")) return entities[code.toLowerCase()] ?? whole;
  const point = Number(code[1].toLowerCase() === "x" ? `0${code.slice(1)}` : code.slice(1));
  return point > 0 && point < 0x110000 ? String.fromCodePoint(point) : whole;
});
const words = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const count = (value: string) => value.split(" ").filter(Boolean).length;

/** Everything a crawler that doesn't run JavaScript can see. */
const visible = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|noscript|template|svg|nav|header|footer)\b[\s\S]*?<\/\1>/gi, " ");

/** The first paragraph after the title answers when it is long enough to say something and isn't another question. */
export function parsePage(html: string) {
  const body = visible(html);
  const [, heading = "", rest = ""] = /<h1\b[^>]*>([\s\S]*?)<\/h1>([\s\S]*)/i.exec(body) ?? [];
  const title = words(heading) || words(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  const first = [...rest.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => words(m[1])).find((p) => count(p) >= 5) ?? "";
  return { title, readable: count(words(body)) >= 50, answersFirst: count(first) >= 8 && count(first) <= 80 && !first.endsWith("?") };
}

/** The start of a page, for writing a better first paragraph. */
export function articleText(html: string) {
  const body = visible(html);
  const [, rest = body] = /<h1\b[^>]*>([\s\S]*)/i.exec(body) ?? [];
  const paragraphs = [...rest.matchAll(/<(?:p|h2|h3|li)\b[^>]*>([\s\S]*?)<\/(?:p|h2|h3|li)>/gi)].map((m) => words(m[1])).filter(Boolean);
  return { first: paragraphs.find((p) => count(p) >= 5) ?? "", text: paragraphs.join("\n").slice(0, 8000) };
}
