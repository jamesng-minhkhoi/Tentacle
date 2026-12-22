/** Shared surface and row class definitions for form fields and popovers. */
export const fieldSurface =
  "w-full bg-canvas type-body text-primary shadow-[var(--input-shadow)] outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus disabled:opacity-40 aria-invalid:outline-1 aria-invalid:outline-solid aria-invalid:outline-danger";

export const readOnlySurface = "read-only:bg-muted read-only:text-primary read-only:cursor-default";

export const popoverSurface = "t-dropdown z-50 rounded-md bg-canvas p-1.5 shadow-[var(--shadow-float)]";

export const optionRow =
  "flex h-10 cursor-default items-center rounded-sm px-3 type-body text-primary outline-none data-highlighted:bg-surface data-disabled:text-disabled";
