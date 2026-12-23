"use client";
import { toast } from "@/components/ui";
import { retryPostAction } from "./actions";

/** Tries failed channels again one by one and says how each ended. True when none is still failing. */
export async function retryPosts(ids: string[]) {
  let fine = true;
  for (const id of ids) {
    const result = await retryPostAction(id);
    if (!result.ok) { toast.error(result.error); fine = false; continue; }
    const { state, error } = result.data;
    if (state === "failed") { toast.error("Still not going through", error ?? undefined); fine = false; }
    else if (state === "published") toast.success("This post already went out", "Nothing was sent twice.");
    else if (state === "sending") toast.show("Waiting for Buffer to confirm", "Check again in a minute.");
    else toast.success("Back in the queue");
  }
  return fine;
}
