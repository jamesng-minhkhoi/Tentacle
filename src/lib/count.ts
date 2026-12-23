const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** "4.2K", or with its word: "4.2K views", "1 view" */
export const countText = (n: number, one?: string) => (one ? `${short.format(n)} ${one}${n === 1 ? "" : "s"}` : short.format(n));
