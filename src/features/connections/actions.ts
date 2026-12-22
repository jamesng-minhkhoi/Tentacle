"use server";
import { act, UserError } from "@/server/action";
import { connectBuffer, disconnectBuffer, refreshChannels } from "@/server/connections";
import { assignChannel, getProduct, listChannels } from "@/server/db/products";

export const saveKey = async (key: string) =>
  act(async () => {
    if (typeof key !== "string" || !key.trim() || key.length > 5000) throw new UserError("Paste a Buffer API key.");
    return connectBuffer(key);
  });

export const reloadChannels = async () => act(() => refreshChannels());
export const forgetKey = async () => act(() => disconnectBuffer());

export const setChannelProduct = async (channelId: string, productId: string | null) =>
  act(async () => {
    if (typeof channelId !== "string" || (productId !== null && typeof productId !== "string")) throw new UserError("That channel can't be changed.");
    if (!(await listChannels()).some((c) => c.id === channelId)) throw new UserError("This channel is no longer in Buffer.");
    if (productId !== null && !(await getProduct(productId))) throw new UserError("This product no longer exists.");
    await assignChannel(channelId, productId);
  });
