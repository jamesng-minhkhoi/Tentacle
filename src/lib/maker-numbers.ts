import type { Books } from "./books";
import { utcMonth } from "./revenue";

export type MakerNumber = { id: "started" | "stopped" | "posts" | "shipped"; text: string; source: string };
export const maxStory = 600;
export const maxOwnNumber = 120;

const people = (n: number, rest: string) => `${n} ${n === 1 ? "person" : "people"} ${rest}`;
const things = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Real numbers a story can start from, people first. A number nobody knows, or a zero, is left out instead of shown as 0. */
export function makerNumbers({ books, posts, shipped, now }: { books: Pick<Books, "newPaying" | "churn"> | null; posts: number; shipped: number | null; now: number }): MakerNumber[] {
  const month = utcMonth(now);
  const started = books?.newPaying?.filter((d) => d.day.startsWith(month)).reduce((sum, d) => sum + d.value, 0) ?? 0;
  const stopped = books?.churn?.find((m) => m.month.startsWith(month))?.lost ?? 0;
  const all: (MakerNumber | false)[] = [
    started > 0 && { id: "started", text: people(started, "started paying"), source: "from Revenue, this month" },
    stopped > 0 && { id: "stopped", text: people(stopped, "stopped paying"), source: "from Revenue, this month" },
    posts > 0 && { id: "posts", text: things(posts, "post went out", "posts went out"), source: "from Queue, last 7 days" },
    Boolean(shipped) && { id: "shipped", text: things(shipped ?? 0, "change shipped", "changes shipped"), source: "from Development, this week" },
  ];
  return all.filter((n) => n !== false);
}
