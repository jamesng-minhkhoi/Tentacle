/** Adds one value to an address that may already have some. */
export const withParam = (href: string, name: string, value: string) => `${href}${href.includes("?") ? "&" : "?"}${name}=${encodeURIComponent(value)}`;
