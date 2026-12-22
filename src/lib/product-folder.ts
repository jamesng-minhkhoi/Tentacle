/** Pure helpers that turn a project folder's files into a product's details. */

/** An http(s) address without any password or token in it, or null. */
export function plainUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.username = "";
    url.password = "";
    return url.href.replace(/\/$/, "");
  } catch { return null; }
}

function repoUrl(remote: string): string | null {
  const value = remote.trim().replace(/^git\+/, "");
  const short = value.match(/^(?:github:)?([\w.-]+\/[\w.-]+)$/);
  if (short) return `https://github.com/${short[1].replace(/\.git$/, "")}`;
  const ssh = value.match(/^(?:ssh:\/\/)?[\w.-]+@([\w.-]+)(?::\d+\/|[:/])(.+)$/);
  const url = plainUrl(ssh ? `https://${ssh[1]}/${ssh[2]}` : value.replace(/^git:\/\//, "https://"));
  return url && url.replace(/\.git$/, "");
}

/** The origin remote wins, because package.json is often copied from a template. */
export function repoFrom(gitConfig: string, repository: unknown): string | null {
  const origin = gitConfig.match(/\[remote "origin"\]([^[]*)/)?.[1].match(/^\s*url\s*=\s*(.+)$/m)?.[1];
  if (origin) return repoUrl(origin);
  const value = repository && typeof repository === "object" && "url" in repository ? repository.url : repository;
  return typeof value === "string" ? repoUrl(value) : null;
}

/** "# **Meowchi**: a cat that sends mail" gives "Meowchi". */
export function readmeName(readme: string): string {
  const heading = readme.match(/^#\s+(.+)$/m)?.[1] ?? readme.match(/<h1[^>]*>([^<]+)</i)?.[1] ?? "";
  const words = heading.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<[^>]+>|[*_`#]/g, "");
  const name = words.split(/\s[-–—|]\s|:\s/)[0].replace(/\p{Extended_Pictographic}|\uFE0F/gu, "").replace(/\s+/g, " ").trim();
  return name.length <= 40 ? name : "";
}

export function readmeSite(readme: string): string | null {
  const link = readme.match(/\[(?:visit |live |our )?(?:web ?site|site|live|demo|app|homepage)\b[^\]]*\]\((https?:\/\/[^)\s]+)\)/i);
  return link && plainUrl(link[1]);
}

/** "my-cool_app" becomes "My cool app". */
export function title(value: string) {
  const words = value.replace(/[-_.]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function slugify(name: string) {
  const plain = name.replace(/[đĐ]/g, "d").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return plain.replace(/[^a-z0-9]+/g, "-").slice(0, 48).replace(/^-+|-+$/g, "") || "product";
}
