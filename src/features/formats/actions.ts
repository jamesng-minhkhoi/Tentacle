"use server";
import { isChannelName } from "@/lib/channels";
import { cleanLink, maxLovedText, ownFormat } from "@/lib/format-rules";
import { isFormatType } from "@/lib/remix-rules";
import type { Format, MediaItem, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { setFormatRemoved } from "@/server/db/create";
import { classifyPost, saveLovedFormat } from "@/server/formats";
import { saveMedia } from "@/server/media";

/** Either the saved format, or why Claude couldn't name it, so the person can pick the type instead. */
export type AddResult = { format: Format } | { needsType: string };

async function readPicture(value: FormDataEntryValue | null): Promise<MediaItem | null> {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > 20 * 1024 * 1024) throw new UserError("That picture is larger than 20 MB.");
  const media = await saveMedia(Buffer.from(await value.arrayBuffer()));
  if (!media.mime.startsWith("image/")) throw new UserError("Use a picture: PNG, JPG or WebP.");
  return media;
}

export async function addLovedPost(form: FormData): Promise<Result<AddResult>> {
  return act(async () => {
    const channel = form.get("channel");
    if (!isChannelName(channel)) throw new UserError("Choose a channel first.");
    const text = String(form.get("text") ?? "").trim().slice(0, maxLovedText);
    if (!text) throw new UserError("Paste the words of the post first.");
    const link = cleanLink(String(form.get("link") ?? ""));
    if (!link.ok) throw new UserError(link.problem);
    const type = form.get("type");
    const file = form.get("picture");
    const hasImage = file instanceof File && file.size > 0;
    let idea;
    if (isFormatType(type)) idea = ownFormat(type, text);
    else {
      try { idea = await classifyPost(text, hasImage, channel); } catch (error) {
        if (error instanceof UserError) return { needsType: error.message };
        throw error;
      }
    }
    return { format: await saveLovedFormat(idea, { text, link: link.value, image: await readPicture(file), channel }) };
  });
}

export async function removeFormat(id: string, removed: boolean): Promise<Result> {
  return act(async () => {
    if (typeof id !== "string" || typeof removed !== "boolean") throw new UserError("That format doesn't exist.");
    await setFormatRemoved(id, removed);
    return undefined;
  });
}
