"use server";
import { act } from "@/server/action";
import { syncPosts } from "@/server/posts";

export const refreshNumbers = async () => act(() => syncPosts());
