"use client";
import { Toaster as Sonner, toast as sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner position="top-center" toastOptions={{
      unstyled: true,
      classNames: {
        toast: "t-toast flex w-full items-center gap-3 rounded-md bg-canvas px-4 py-3 shadow-[var(--shadow-float)]",
        title: "type-body text-primary",
        description: "type-small text-secondary",
      },
    }} />
  );
}

export const toast = {
  show: (title: string, description?: string) => void sonner(title, { description }),
  success: (title: string, description?: string) => void sonner.success(title, { description }),
  error: (title: string, description?: string) => void sonner.error(title, { description }),
};
