import type { ReactNode } from "react";
import { cn } from "./cn";

const gaps = {
  0: "gap-0", 1: "gap-1", 1.5: "gap-1.5", 2: "gap-2", 3: "gap-3", 4: "gap-4", 5: "gap-5",
  6: "gap-6", 8: "gap-8", 10: "gap-10", 12: "gap-12", 16: "gap-16",
};
const aligns = { start: "items-start", center: "items-center", end: "items-end", stretch: "items-stretch" };
const justifies = { start: "justify-start", center: "justify-center", end: "justify-end", between: "justify-between" };

type FlexProps = {
  children: ReactNode;
  gap?: keyof typeof gaps;
  align?: keyof typeof aligns;
  justify?: keyof typeof justifies;
};

export function Stack({ children, gap = 4, align = "stretch", justify = "start" }: FlexProps) {
  return <div className={cn("flex min-w-0 flex-col", gaps[gap], aligns[align], justifies[justify])}>{children}</div>;
}

export function Inline({ children, gap = 2, align = "center", justify = "start", wrap = true }: FlexProps & { wrap?: boolean }) {
  return <div className={cn("flex min-w-0", wrap && "flex-wrap", gaps[gap], aligns[align], justifies[justify])}>{children}</div>;
}

const columns = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
};

export function Grid({ children, cols = 3, gap = 4 }: { children: ReactNode; cols?: keyof typeof columns; gap?: keyof typeof gaps }) {
  return <div className={cn("grid", columns[cols], gaps[gap])}>{children}</div>;
}

const widths = { sm: "max-w-xl", md: "max-w-3xl", lg: "max-w-5xl", full: "max-w-none" };

export function Container({ children, width = "lg" }: { children: ReactNode; width?: keyof typeof widths }) {
  return <div className={cn("mx-auto w-full px-5 py-8 sm:px-8 sm:py-12", widths[width])}>{children}</div>;
}
