import { Chip, Skeleton, SkeletonReveal, SoftText, type IconName } from "@/components/ui";
import { states, type StateOf, type StatefulObject, type Tone } from "@/lib/ontology";

const glyphs: Record<Tone, IconName> = { neutral: "circle", info: "clock", waiting: "inbox", success: "check", danger: "alert" };

type StatusChipProps<O extends StatefulObject> =
  | { object: O; state: StateOf<O>; loading?: boolean }
  | { loading: true; object?: O; state?: StateOf<O> };

/** The only way to show an object's state: tone and glyph come from the ontology (C3, C4). */
export function StatusChip<O extends StatefulObject>({ object, state, loading }: StatusChipProps<O>) {
  const tone: Tone = object && state ? (states[object] as Record<string, Tone>)[state] : "neutral";
  const label = state ? state.charAt(0).toUpperCase() + state.slice(1) : "Loading";

  return (
    <SkeletonReveal inline loading={loading} skeleton={<Skeleton shape="chip" />}>
      <Chip tone={tone} icon={glyphs[tone]}>
        <SoftText text={label} />
      </Chip>
    </SkeletonReveal>
  );
}
