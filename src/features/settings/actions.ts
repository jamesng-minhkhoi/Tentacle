"use server";
import { isModule } from "@/lib/modules";
import type { Module } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { connectBuffer, disconnectBuffer, refreshChannels } from "@/server/connections";
import { assignChannel, getProduct, listChannels, type ProductDetail } from "@/server/db/products";
import { addIcon, changeIcon } from "@/server/icons";
import { connectPolar, disconnectPolar, pickPolarItem, refreshPolarItems } from "@/server/polar-sales";
import { addProductLanguage, changeDetail, removeProductLanguage, setModule, selectProductLanguage } from "@/server/products";
import { saveGoogleClient } from "@/server/search";

const details: ProductDetail[] = ["name", "folderPath", "siteUrl", "repoUrl", "appleCampaign"];
const short = (value: unknown, max = 2000): value is string => typeof value === "string" && value.length <= max && !value.includes("\0");

export const saveDetail = async (id: string, detail: ProductDetail, value: string) =>
  act(async () => {
    if (!short(id) || !details.includes(detail) || !short(value)) throw new UserError("That value can't be used.");
    return changeDetail(id, detail, value);
  });

export const addLanguage = async (id: string, code: string) =>
  act(async () => {
    if (!short(id) || !short(code, 30)) throw new UserError("That language can't be added.");
    return addProductLanguage(id, code);
  });

export const removeLanguage = async (id: string, code: string) =>
  act(async () => {
    if (!short(id) || !short(code, 30)) throw new UserError("That language can't be removed.");
    return removeProductLanguage(id, code);
  });

export const selectLanguage = async (id: string, code: string) =>
  act(async () => {
    if (!short(id) || !short(code, 30)) throw new UserError("That language can't be used.");
    return selectProductLanguage(id, code, { addIfMissing: true });
  });

export const pickIcon = async (id: string, icon: string | null) =>
  act(async () => {
    if (!short(id) || (icon !== null && !short(icon, 100))) throw new UserError("That icon can't be used.");
    await changeIcon(id, icon);
  });

export const uploadIcon = async (id: string, form: FormData) =>
  act(async () => {
    const file = form instanceof FormData ? form.get("file") : null;
    if (!short(id) || !(file instanceof File) || file.size === 0) throw new UserError("That file is empty.");
    return addIcon(id, file.name, Buffer.from(await file.arrayBuffer()));
  });

export const switchModule = async (id: string, module: Module, on: boolean) =>
  act(async () => {
    if (!short(id) || !isModule(module)) throw new UserError("That can't be switched.");
    await setModule(id, module, on === true);
  });

export const saveClient = async (values: Record<string, string>) =>
  act(async () => {
    if (!short(values?.client, 500) || !short(values.secret, 500)) throw new UserError("Paste the client ID and secret.");
    await saveGoogleClient(values.client, values.secret);
  });

export const saveKey = async (key: string) =>
  act(async () => {
    if (!short(key, 5000) || !key.trim()) throw new UserError("Paste a Buffer API key.");
    return connectBuffer(key);
  });

export const reloadChannels = async () => act(() => refreshChannels());
export const forgetKey = async () => act(() => disconnectBuffer());

export const savePolarToken = async (token: string) =>
  act(async () => {
    if (!short(token, 5000) || !token.trim()) throw new UserError("Paste a Polar access token.");
    return connectPolar(token);
  });

export const forgetPolar = async () => act(() => disconnectPolar());
export const readPolarItems = async () => act(() => refreshPolarItems(), { refresh: false });

export const setPolarItem = async (productId: string, itemId: string, mine: boolean) =>
  act(async () => {
    if (!short(productId) || !short(itemId) || !(await getProduct(productId))) throw new UserError("That can't be changed.");
    await pickPolarItem(productId, itemId, mine === true);
  });

export const setChannelProduct = async (channelId: string, productId: string | null) =>
  act(async () => {
    if (typeof channelId !== "string" || (productId !== null && typeof productId !== "string")) throw new UserError("That channel can't be changed.");
    const channel = (await listChannels()).find((c) => c.id === channelId);
    if (!channel) throw new UserError("This channel is no longer in Buffer.");
    if (productId !== null && !(await getProduct(productId))) throw new UserError("This product no longer exists.");
    await assignChannel(channelId, productId);
  });
