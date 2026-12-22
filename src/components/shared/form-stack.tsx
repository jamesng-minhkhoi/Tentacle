"use client";
import type { ReactNode } from "react";

/** Fields and their buttons as a real form, so Enter submits. */
export function FormStack({ children, actions, onSubmit }: { children: ReactNode; actions: ReactNode; onSubmit: () => void }) {
  return (
    <form noValidate className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <div className="flex flex-col gap-4">{children}</div>
      <div className="flex flex-wrap justify-end gap-2">{actions}</div>
    </form>
  );
}
