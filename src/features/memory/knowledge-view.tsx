"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useState } from "react";
import { TopicBoard, TopicLines } from "@/components/shared";
import { toast } from "@/components/ui";
import type { Kind, Line, Topic } from "@/lib/topics";
import type { Result } from "@/lib/types";
import { addLines, changeKind, decideRelease, hideLines, hideTopic, newTopic, suggestLines, undoRelease, updateLine } from "../knowledge/actions";
import { lookInFolder } from "./actions";

type Props = {
  product: { id: string; name: string }; slug: string; kind: Kind; topics: Topic[]; lines: Line[];
  releases: { id: string; name: string }[];
};

async function commit<T>(work: Promise<Result<T>>, title?: string, undo?: (data: T) => Promise<Result<unknown>>) {
  const result = await work.catch(() => null);
  if (!result?.ok) {
    toast.error("Couldn’t do that", result?.error ?? "Check that Tentacle is still running and try again.");
    return null;
  }
  if (title && undo) toast.undo({ title, onUndo: () => startTransition(async () => { await commit(undo(result.data)); }) });
  return result;
}

function useReleases(id: string) {
  const router = useRouter();
  useEffect(() => {
    let current = true;
    void lookInFolder(id).then(result => {
      if (current && result.ok && result.data.added) router.refresh();
    }).catch(() => undefined);
    return () => { current = false; };
  }, [id, router]);
}

function useOffers(id: string, topic: string, add: (value: string) => Promise<boolean>) {
  const [pending, setPending] = useState<string[]>([]);
  const [finding, setFinding] = useState(false);
  const find = async () => {
    setFinding(true);
    const result = await commit(suggestLines(id, topic));
    setFinding(false);
    if (!result) return;
    setPending(result.data);
    if (!result.data.length) toast.show("No suggestions for this topic yet.");
  };
  const decide = async (key: string, accept: boolean, release: boolean) => {
    if (release) return Boolean(await commit(decideRelease(id, key, accept), accept ? "Added release" : "Skipped release", line => undoRelease(id, key, line)));
    if (accept && !await add(key)) return false;
    setPending(list => list.filter(s => s !== key));
    return true;
  };
  return { suggestions: pending, onFind: find, finding, onDecide: decide };
}

function Detail({ product, slug, current, topics, lines, releases, focus, search, back }: Props & {
  current: Topic; search: string; focus: number; back: () => void;
}) {
  const { id } = product;
  const router = useRouter();
  const [visible, hide] = useOptimistic(lines, (all, key: string) => all.filter(l => l.id !== key));
  const shown = visible.filter(l => search ? l.text.toLowerCase().includes(search.toLowerCase()) : l.topic === current.id);
  const add = async (text: string) => Boolean(await commit(addLines(id, current.id, text), "Added to " + current.name,
    ids => hideLines(id, ids, current.id === "quotes", true)));
  const offers = useOffers(id, current.id, add);
  const remove = (line: Line) => startTransition(async () => {
    hide(line.id);
    const toggle = (value: boolean) => hideLines(id, [line.id], Boolean(line.quote), value);
    await commit(toggle(true), "Removed 1 line", () => toggle(false));
  });
  const edit = async (line: Line, topic: string, text: string) => {
    const update = (dest: string, value: string) => updateLine(id, line.id, Boolean(line.quote), dest, value);
    return Boolean(await commit(update(topic, text), "Changed 1 line", () => update(line.topic, line.text)));
  };
  const removeTopic = async () => {
    if (await commit(hideTopic(id, current.id, true), "Moved lines to About", () => hideTopic(id, current.id, false))) back();
  };
  const href = (line: Line) => "/p/" + slug + "/socials/queue?" + (line.quote ? "asset=" : "line=") + encodeURIComponent(line.id);
  return <TopicLines {...offers} current={current} topics={topics} lines={shown} search={search} focus={focus}
    releases={current.id === "features" ? releases : []} onBack={back} onDelete={removeTopic} onAdd={add}
    onEdit={edit} onRemove={remove} href={href} onWrite={line => router.push(href(line))} />;
}

export function KnowledgeView(props: Props) {
  const { product, topics, kind, lines, slug } = props;
  const router = useRouter();
  useReleases(product.id);
  const requested = useSearchParams().get("topic");
  const selected = topics.find(t => t.id === requested);
  const current = selected ?? topics[0];
  const [search, setSearch] = useState("");
  const [focus, setFocus] = useState({ topic: "", request: 0 });
  const base = "/p/" + slug + "/socials/knowledge";
  const open = (topic?: { id: string }, answer = false) => {
    setSearch("");
    setFocus(prev => ({ topic: answer && topic ? topic.id : "", request: prev.request + 1 }));
    router.push(topic ? base + "?topic=" + encodeURIComponent(topic.id) : base);
  };
  const create = async (name: string) => {
    const result = await commit(newTopic(product.id, name));
    if (result) open({ id: result.data }, true);
    return Boolean(result);
  };
  const change = async (next: Kind) => {
    if (await commit(changeKind(product.id, next), "Changed product kind", () => changeKind(product.id, kind))) open();
  };
  return <TopicBoard product={product.name} kind={kind} topics={topics} lines={lines} current={current} detail={Boolean(selected)}
    search={search} onSearch={setSearch} onOpen={open} onNew={create} onKind={change}>
    <Detail key={current.id} {...props} current={current} search={search} focus={focus.topic === current.id && selected ? focus.request : 0} back={() => open()} />
  </TopicBoard>;
}
