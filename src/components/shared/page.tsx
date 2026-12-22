import type { ReactNode } from "react";
import { LoadingState } from "./states";

const widths = { full: "max-w-[1400px]", reading: "max-w-[760px] self-center" };

/** The area right of the sidebar: 32/48 padding and 24 between blocks, as on the canvas. */
export function Page({ children, roomy }: { children: ReactNode; /** Settings: 40 on top and 28 between blocks. */ roomy?: boolean }) {
  return <div className={`mx-auto flex min-h-full w-full max-w-[1496px] flex-col px-5 py-6 sm:px-8 lg:px-12 ${roomy ? "gap-7 lg:py-10" : "gap-6 lg:py-8"}`}>{children}</div>;
}

export function PageBody({ children, width = "full" }: { children: ReactNode; width?: keyof typeof widths }) {
  return <div className={`w-full ${widths[width]}`}>{children}</div>;
}

export function PageLoading() {
  return <Page><LoadingState rows={4} /></Page>;
}
