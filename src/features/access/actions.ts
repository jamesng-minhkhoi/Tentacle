"use server";
import { cookies, headers } from "next/headers";
import type { Result } from "@/lib/types";
import {
  cameThrough,
  isOwnPage,
  makeSession,
  PASSWORD_MAX,
  readAccess,
  SESSION_COOKIE,
  SESSION_DAYS,
  trySignIn,
} from "@/server/access";
import { act } from "@/server/action";

const WRONG_PASSWORD = "That password isn't right.";
const TOO_MANY_TRIES = "Too many tries. Wait 15 minutes, then try again.";

/** Signs in from outside the Mac. Does not use act(), because there is no session yet. */
export async function signIn(password: string): Promise<Result> {
  const h = await headers();
  const access = readAccess();
  if (!access || !cameThrough(h) || !isOwnPage(h, true, access)) {
    return { ok: false, error: WRONG_PASSWORD };
  }
  if (typeof password !== "string" || password.length > PASSWORD_MAX) {
    return { ok: false, error: WRONG_PASSWORD };
  }
  const attempt = await trySignIn(access, password, h.get("cf-connecting-ip"));
  if (attempt === "limited") return { ok: false, error: TOO_MANY_TRIES };
  if (attempt === "wrong") return { ok: false, error: WRONG_PASSWORD };
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, makeSession(access), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return { ok: true, data: undefined };
}

/** Signs out this browser only. Keeps Secure and Path=/ so the __Host- cookie clears cleanly. */
export const signOut = async () => act(async () => {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}, { refresh: false });
