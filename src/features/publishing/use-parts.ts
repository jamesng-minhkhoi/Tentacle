"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui";
import { blanksIn, cleanAnswer, fillBlanks } from "@/lib/blanks";
import { splitText } from "@/lib/post-tips";
import type { EditorPart } from "./composer-data";

export type KeyedPart = EditorPart & { key: string };
let made = 0;
const keyed = (part: EditorPart): KeyedPart => ({ ...part, key: `part-${++made}` });
export const plain = (parts: KeyedPart[]): EditorPart[] => parts.map(({ text, media, source }) => ({ text, media, ...(source && { source }) }));

function swap<T>(all: T[], from: number, to: number) {
  const next = [...all];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** The parts of the post being written, which one is being edited, and which blank is being asked about. */
export function useParts(initial: EditorPart[]) {
  const [parts, setParts] = useState(() => initial.map(keyed));
  const [current, setCurrent] = useState(parts[0].key);
  const [asking, setAsking] = useState<{ key: string; blank: string } | null>(null);
  const notes = useRef<(string | number)[]>([]);
  /** Undo changes what is on screen, so it goes when the dialog does. */
  useEffect(() => { const shown = notes.current; return () => { for (const id of shown) toast.dismiss(id); }; }, []);
  const offerUndo = (title: string, onUndo: () => void) => { notes.current.push(toast.undo({ title, onUndo })); };

  const change = (key: string, next: (part: KeyedPart) => Partial<EditorPart>) => setParts((all) => all.map((p) => (p.key === key ? { ...p, ...next(p) } : p)));

  const add = () => {
    const part = keyed({ text: "", media: [] });
    setParts((all) => [...all, part]);
    setCurrent(part.key);
  };
  const remove = (key: string) => {
    const at = parts.findIndex((p) => p.key === key);
    const gone = parts[at];
    if (!gone || parts.length === 1) return;
    setParts((all) => all.filter((p) => p.key !== key));
    setCurrent((parts[at - 1] ?? parts[at + 1]).key);
    if (gone.text.trim() || gone.media.length) offerUndo("Part removed", () => { setParts((all) => all.toSpliced(at, 0, gone)); setCurrent(gone.key); });
  };
  const split = (key: string, at: number) => {
    const whole = parts.find((p) => p.key === key);
    if (!whole) return;
    const [head, tail] = splitText(whole.text, at);
    const rest = keyed({ text: tail, media: [], ...(whole.source && { source: whole.source }) });
    setParts((all) => all.flatMap((p) => (p.key === key ? [{ ...p, text: head }, rest] : [p])));
    setCurrent(rest.key);
    offerUndo("Split into two parts", () => {
      setParts((all) => {
        const second = all.find((p) => p.key === rest.key);
        if (!second || !all.some((p) => p.key === key)) return all;
        const joined = (first: KeyedPart) => (first.text === head && second.text === tail ? whole.text : `${first.text}\n\n${second.text}`);
        return all.flatMap((p) => (p.key === rest.key ? [] : [p.key === key ? { ...p, text: joined(p), media: [...p.media, ...second.media] } : p]));
      });
      setCurrent(key);
    });
  };
  const addLink = (link: string) => setParts((all) => all.map((p, i) => (i === all.length - 1 ? { ...p, text: p.text.trim() ? `${p.text.trimEnd()}\n\n${link}` : link } : p)));
  /** The same blank can stand in several parts. One answer fills them all. */
  const fill = (blank: string, words: string) => {
    const answer = cleanAnswer(words);
    if (!answer) return;
    setParts((all) => all.map((p) => (blanksIn(p.text).includes(blank) ? { ...p, text: fillBlanks(p.text, { [blank]: answer }), source: "from your answers" } : p)));
    setAsking(null);
  };
  const ask = (key: string, blank: string) => { setCurrent(key); setAsking({ key, blank }); };
  const askFirst = () => {
    const part = parts.find((p) => blanksIn(p.text).length);
    if (part) ask(part.key, blanksIn(part.text)[0]);
  };

  return {
    parts, current, setCurrent, asking, ask, askFirst, stopAsking: () => setAsking(null), fill, add, remove, split, addLink,
    setText: (key: string, text: string) => change(key, () => ({ text })),
    move: (from: number, to: number) => { if (to >= 0 && to < parts.length) setParts((all) => swap(all, from, to)); },
    addMedia: (key: string, item: EditorPart["media"][number]) => change(key, (p) => ({ media: [...p.media, item] })),
    removeMedia: (key: string, index: number) => change(key, (p) => ({ media: p.media.filter((_, i) => i !== index) })),
    moveMedia: (key: string, from: number, to: number) => change(key, (p) => ({ media: swap(p.media, from, to) })),
    replaceAllMedia: (updater: (media: EditorPart["media"]) => EditorPart["media"]) => setParts((all) => all.map((p) => ({ ...p, media: updater(p.media) }))),
  };
}
