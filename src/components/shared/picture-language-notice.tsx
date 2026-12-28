"use client";
import { useRef } from "react";
import { Button, Icon } from "@/components/ui";
import { languageName } from "@/lib/languages";

/** Amber non-blocking notice shown in Composer/Remix when a picture has no version for the post's language. */
export function PictureLanguageNotice({ targetLanguage, usingLanguage, onAddVersion, onUseNoWords, busy }: {
  targetLanguage: string;
  usingLanguage: string | null;
  onAddVersion: (file: File) => void;
  onUseNoWords?: () => void;
  busy?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const target = languageName(targetLanguage);
  const headline = usingLanguage
    ? `This screenshot is in ${languageName(usingLanguage)}. There’s no ${target} version yet.`
    : `This screenshot’s language isn’t known. There’s no ${target} version yet.`;
  return (
    <div role="status" className="flex flex-col gap-2.5 rounded-tile bg-waiting-bg px-3.5 py-3 type-small !leading-[1.45] text-waiting">
      <p className="font-medium">{headline}</p>
      <div className="flex flex-wrap gap-2">
        <input ref={inputRef} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label={`Add ${target} version`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onAddVersion(file);
          }} />
        <Button size="sm" loading={busy} onClick={() => inputRef.current?.click()}>Add {target} version</Button>
        {onUseNoWords && <Button size="sm" disabled={busy} onClick={onUseNoWords}>Use one without words</Button>}
      </div>
    </div>
  );
}

/** Quiet confirmation under the picture strip when a version matched the post's language. */
export function PickedLanguageNote({ language }: { language: string }) {
  return (
    <p className="flex items-center gap-1.5 type-small text-secondary">
      <Icon name="check" size="sm" />
      <span>{languageName(language)} version picked for you</span>
    </p>
  );
}
