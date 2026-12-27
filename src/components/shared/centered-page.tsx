import type { ReactNode } from "react";

/** Centers one focused panel in the window, for screens without the sidebar. */
export function CenteredPage({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  return (
    <main className={`flex w-full items-center justify-center bg-canvas px-5 py-10 ${compact ? "" : "min-h-dvh"}`}>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
