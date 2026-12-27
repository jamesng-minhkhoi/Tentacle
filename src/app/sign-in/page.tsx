import type { Metadata } from "next";
import { SignIn } from "@/features/access";

export const metadata: Metadata = { title: "Sign in · Tentacle" };

export default function SignInPage() {
  return <SignIn />;
}
