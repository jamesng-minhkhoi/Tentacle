import { BlankText } from "./blanks";

const looks = {
  /** A draft in the post grid. */
  variant: { gap: "gap-3.5", row: "gap-2.5", text: "text-[13.5px] leading-[1.42]", single: "text-[15.7px] leading-[1.4]" },
  /** An example on the Formats page. */
  example: { gap: "gap-2", row: "gap-2.5", text: "text-[15px] leading-[1.3]", single: "text-[18px] leading-[1.32]" },
};

/** A post's words. Several parts are numbered and joined by a line. */
export function PartList({ parts, size }: { parts: string[]; size: keyof typeof looks }) {
  const look = looks[size];
  if (parts.length === 1) return <span className={`block font-medium break-words whitespace-pre-line text-ink ${look.single}`}><BlankText text={parts[0]} /></span>;
  return (
    <span className={`flex flex-col ${look.gap}`}>
      {parts.map((part, i) => (
        <span key={i} className={`relative flex ${look.row}`}>
            <span aria-hidden className="relative z-1 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-muted type-micro text-neutral">{i + 1}</span>
            {i < parts.length - 1 && <span aria-hidden className={`absolute top-5 left-[8.25px] w-[1.5px] bg-(--border-step) ${size === "example" ? "-bottom-1.5" : "-bottom-3"}`} />}
            <span className={`min-w-0 font-medium break-words whitespace-pre-line text-ink ${look.text}`}><BlankText text={part} /></span>
          </span>
      ))}
    </span>
  );
}
