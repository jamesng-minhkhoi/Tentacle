"use client";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Icon, Link, type IconName } from "@/components/ui";

/** A folder has `items`. Without its own `href` it only opens and closes. */
export type NavNode = { label: string; /** Pages only; folders draw their own. */ icon?: IconName; href?: string; count?: number; /** Another address that belongs to this row. */ also?: string; items?: NavNode[] };

export const navRow = "focus-ring flex min-w-0 shrink-0 items-center rounded-full transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary";
export const navCurrent = "bg-canvas text-primary shadow-[var(--shadow-hairline)]";

const storageKey = "tentacle-closed-folders";
const changed = "tentacle-folders";
let closedNow = "";
function readClosed() {
  try { closedNow = localStorage.getItem(storageKey) ?? ""; } catch { /* Without storage, folders are remembered until a reload. */ }
  return closedNow;
}
function subscribe(notify: () => void) {
  window.addEventListener(changed, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(changed, notify); window.removeEventListener("storage", notify); };
}
function toggle(id: string) {
  const closed = readClosed().split("\n").filter(Boolean);
  closedNow = (closed.includes(id) ? closed.filter((c) => c !== id) : [...closed, id]).join("\n");
  try { localStorage.setItem(storageKey, closedNow); } catch { /* Same as above. */ }
  window.dispatchEvent(new Event(changed));
}

const isAt = (node: NavNode, path: string) => path === node.href || path === node.also || (!node.items && Boolean(node.href) && path.startsWith(`${node.href}/`));
export const holds = (node: NavNode, path: string): boolean => isAt(node, path) || Boolean(node.items?.some((item) => holds(item, path)));
export const total = (node: NavNode): number => (node.count ?? 0) + (node.items ?? []).reduce((sum, item) => sum + total(item), 0);

function Count({ value }: { value: number }) {
  return value > 0 ? <span className="ml-auto pl-2 type-caption text-secondary tabular-nums">{value}</span> : null;
}

function Page({ node, path }: { node: NavNode; path: string }) {
  const current = isAt(node, path);
  return (
    <Link href={node.href ?? "#"} unstyled aria-current={current ? "page" : undefined} className={`${navRow} h-7.5 gap-2 pr-3 pl-2 type-compact ${current ? navCurrent : "text-secondary"}`}>
      {node.icon && <Icon name={node.icon} />}<span className="truncate">{node.label}</span><Count value={total(node)} />
    </Link>
  );
}

function Folder({ node, path, id, closed }: { node: NavNode; path: string; id: string; closed: string[] }) {
  const open = !closed.includes(id);
  const here = isAt(node, path);
  const inside = holds(node, path);
  // A closed folder stands in for the current page inside it.
  const look = here || (inside && !open) ? navCurrent : inside ? "text-primary" : "text-secondary";
  const count = <Count value={open ? node.count ?? 0 : total(node)} />;
  const icon = <Icon name={open ? "folder-open" : "folder"} />;
  const label = <span className="truncate">{node.label}</span>;
  const fold = () => toggle(id);
  return (
    <>
      {node.href ? (
        <div className={`${navRow} h-7.5 type-compact ${look}`}>
          <button type="button" aria-expanded={open} aria-label={`${node.label} folder`} onClick={fold} className="focus-ring flex h-full shrink-0 items-center rounded-full pr-1 pl-2">{icon}</button>
          <Link href={node.href} unstyled aria-current={here ? "page" : undefined} className="focus-ring flex h-full min-w-0 flex-1 items-center rounded-full pr-3 pl-1"
            onClick={(e) => { if (here) { e.preventDefault(); fold(); } else if (!open) fold(); }}>{label}{count}</Link>
        </div>
      ) : (
        <button type="button" aria-expanded={open} onClick={fold} className={`${navRow} h-7.5 w-full gap-2 pr-3 pl-2 type-compact ${look}`}>{icon}{label}{count}</button>
      )}
      {open && <Branch nodes={node.items ?? []} path={path} id={id} closed={closed} nested />}
    </>
  );
}

/** The line runs down to the last row and turns into each one. */
const line = "relative py-px pl-3 before:absolute before:top-0 before:left-0 before:h-full before:w-px before:bg-(--border-dashed) last:before:h-4 after:absolute after:top-4 after:left-0 after:h-px after:w-2.5 after:bg-(--border-dashed)";

function Branch({ nodes, path, id, closed, nested }: { nodes: NavNode[]; path: string; id: string; closed: string[]; nested?: boolean }) {
  return (
    <ul className={nested ? "-mb-px ml-3 pt-px" : "ml-6.5"}>
      {nodes.map((node) => (
        <li key={node.label} className={line}>
          {node.items ? <Folder node={node} path={path} id={`${id}/${node.label}`} closed={closed} /> : <Page node={node} path={path} />}
        </li>
      ))}
    </ul>
  );
}

/** Pages as a folder tree. Everything is open until a folder is closed, and that is remembered on this Mac. */
export function NavTree({ id, nodes }: { id: string; nodes: NavNode[] }) {
  const path = usePathname();
  const closed = useSyncExternalStore(subscribe, readClosed, () => "").split("\n");
  return <Branch nodes={nodes} path={path} id={id} closed={closed} />;
}
