"use client";
import { createContext, useContext, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "./motion";
import { Notice, TextSwap } from "./motion-primitives";

const FieldContext = createContext<{ id: string; describedBy?: string; invalid: boolean } | null>(null);

export function useFieldProps() {
  const field = useContext(FieldContext);
  return field ? { id: field.id, "aria-describedby": field.describedBy, "aria-invalid": field.invalid || undefined } : {};
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  const id = useId();
  const message = error ?? hint;
  const shakeRef = useRef<HTMLDivElement>(null);
  const prevErrorRef = useRef(error);

  useLayoutEffect(() => {
    const prev = prevErrorRef.current;
    prevErrorRef.current = error;
    const el = shakeRef.current;
    if (!el) return;
    if (!error) {
      el.classList.remove("is-shaking");
      return;
    }
    if (error !== prev && !prefersReducedMotion()) {
      el.classList.remove("is-shaking");
      void el.offsetWidth;
      el.classList.add("is-shaking");
    }
  }, [error]);

  return (
    <FieldContext.Provider value={{ id, describedBy: message ? `${id}-message` : undefined, invalid: Boolean(error) }}>
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="type-label text-primary">{label}</label>
        <div
          ref={shakeRef}
          className="t-input"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.classList.remove("is-shaking");
          }}
        >
          {children}
        </div>
        <Notice open={Boolean(message)}>
          <TextSwap
            id={`${id}-message`}
            role={error ? "alert" : undefined}
            text={message}
            tone={error ? "danger" : "secondary"}
          />
        </Notice>
      </div>
    </FieldContext.Provider>
  );
}
