"use client";
import { useEffect, useState } from "react";
import { LovedPostBox } from "@/components/shared";
import { Button, Dialog, Inline, Input, Pill, Stack, Text, toast } from "@/components/ui";
import type { ChannelName } from "@/lib/channels";
import { cleanLink, maxLovedText, savedTypes } from "@/lib/format-rules";
import { formatTypes } from "@/lib/remix-rules";
import type { FormatType } from "@/lib/types";
import { addLovedPost } from "./actions";

const types = savedTypes.map((t): [FormatType, string] => [t, formatTypes[t]]);

export function AddPostDialog({ open, channel, onOpenChange, onUndo }: { open: boolean; channel: ChannelName; onOpenChange: (open: boolean) => void; onUndo: (id: string) => void }) {
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [type, setType] = useState<FormatType | null>(null);
  /** Set when Claude couldn't name the format, so the person picks the type. */
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  const choosePicture = (file: File | null) => {
    if (file && !file.type.startsWith("image/")) return toast.error("Use a picture", "PNG, JPG or WebP.");
    setPicture(file && { file, url: URL.createObjectURL(file) });
  };
  const reset = () => { setText(""); setLink(""); setPicture(null); setType(null); setFailure(null); };

  const save = async () => {
    const checked = cleanLink(link);
    if (!checked.ok) return toast.error(checked.problem);
    const form = new FormData();
    form.set("text", text);
    form.set("link", link);
    form.set("channel", channel);
    if (picture) form.set("picture", picture.file);
    if (failure && type) form.set("type", type);
    setSaving(true);
    const result = await addLovedPost(form).catch(() => null);
    setSaving(false);
    if (!result?.ok) return toast.error("Couldn't add this post", result?.error ?? "Nothing was lost. Try again.");
    if ("needsType" in result.data) { setFailure(result.data.needsType); return; }
    const { format } = result.data;
    reset();
    onOpenChange(false);
    toast.undo({ title: `Added ${format.name}`, description: format.why, post: { text: format.example }, onUndo: () => onUndo(format.id) });
  };

  return (
    <Dialog size="wide" title="Whose posts do you wish you’d made?" open={open} onOpenChange={onOpenChange}
      footer={<Button variant="primary" loading={saving} disabled={!text.trim() || Boolean(failure && !type)} onClick={save}>{saving ? "Finding the format" : "Add to my bank"}</Button>}>
      <Stack gap={5}>
        <LovedPostBox text={text} maxLength={maxLovedText} picture={picture?.url ?? null} disabled={saving} onText={setText} onPicture={choosePicture} />
        <Input aria-label="Link to the post" type="url" placeholder="Link to the post, if you have it" value={link} maxLength={500} disabled={saving} onChange={(event) => setLink(event.target.value)} />
        {failure ? (
          <Stack gap={3}>
            <Text variant="small" tone="secondary">{`${failure} You can also pick what it is and save it now.`}</Text>
            <Inline gap={2}>{types.map(([value, label]) => <Pill key={value} pressed={type === value} disabled={saving} onClick={() => setType(value)}>{label}</Pill>)}</Inline>
          </Stack>
        ) : <Text variant="small" tone="secondary">{saving ? "Reading how it’s built. This can take up to 40 seconds." : "I’ll find the format and say why it works. The link is only kept as a note, never opened."}</Text>}
      </Stack>
    </Dialog>
  );
}
