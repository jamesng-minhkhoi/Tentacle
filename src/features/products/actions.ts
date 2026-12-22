"use server";
import { act, UserError } from "@/server/action";
import { getProduct, setProductRemoved } from "@/server/db/products";
import { addProduct, readProductFolder, renameProduct, type NewProductInput } from "@/server/products";

/** Actions are open endpoints: never trust that an argument is a short string. */
function words(value: unknown, max = 2000): string {
  if (typeof value !== "string" || value.length > max || value.includes("\0")) throw new UserError("That value can't be used.");
  return value;
}

export const readFolder = async (path: string) => act(() => readProductFolder(words(path)), { refresh: false });

export const createProduct = async (input: NewProductInput) =>
  act(async () => {
    const { id, slug, name } = await addProduct({
      folderPath: words(input?.folderPath), name: words(input?.name), siteUrl: words(input?.siteUrl), repoUrl: words(input?.repoUrl),
    });
    return { id, slug, name };
  });

export const setProductName = async (id: string, name: string) => act(() => renameProduct(words(id), words(name)));

export const setRemoved = async (id: string, removed: boolean) =>
  act(async () => {
    if (!(await getProduct(words(id)))) throw new UserError("This product no longer exists.");
    await setProductRemoved(id, removed === true);
  });
