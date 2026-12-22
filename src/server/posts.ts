import "server-only";
import type { Draft, Post } from "@/lib/types";

export type When = { mode: "queue" } | { mode: "schedule"; dueAt: number } | { mode: "now" };

/** The only path to Buffer's createPost. Validates every channel first, so it sends to all of them or none. */
export async function sendDraft(draft: Draft, when: When): Promise<Post[]> { void draft; void when; throw new Error("not built"); }
/** Undo: takes scheduled posts back out of Buffer and restores the draft. Refuses once a post is published. */
export async function undoSend(groupId: string): Promise<Draft> { void groupId; throw new Error("not built"); }
export async function updateScheduled(groupId: string, change: { caption?: string; media?: Draft["media"]; dueAt?: number }): Promise<Post[]> { void groupId; void change; throw new Error("not built"); }
/** Looks for the post in Buffer first and only sends again when it is confirmed absent. */
export async function retryPost(postId: string): Promise<Post> { void postId; throw new Error("not built"); }
/** Next free time across these channels' Buffer slots, or null when no slots are known. */
export async function nextFreeSlot(channelIds: string[]): Promise<number | null> { void channelIds; throw new Error("not built"); }
/** Pulls status and metrics. Skips when synced recently unless `force`. Never throws: reports stale instead. */
export async function syncPosts(options?: { force?: boolean }): Promise<{ syncedAt: number | null; error: string | null }> { void options; throw new Error("not built"); }
