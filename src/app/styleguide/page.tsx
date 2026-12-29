import type { Metadata } from "next";
import { BodyMapDemo } from "@/components/bodymap/BodyMapDemo";
import { EmptyState } from "@/components/marble/EmptyState";
import * as Icons from "@/components/marble/icons";
import {
  Button,
  PageHeader,
  SectionLabel,
  Slab,
} from "@/components/marble/primitives";
import { TierMedallion } from "@/components/marble/TierMedallion";
import { UnitValue } from "@/components/marble/UnitValue";
import { TIERS } from "@/lib/calc/tiers";
import { toSI } from "@/lib/units/units";

export const metadata: Metadata = { title: "Style guide" };

const SWATCHES = [
  ["bg", "Background"],
  ["surface", "Surface"],
  ["surface-2", "Surface 2"],
  ["vein", "Vein"],
  ["text", "Text"],
  ["muted", "Muted"],
  ["accent", "Gold leaf"],
  ["accent-text", "Gold text"],
  ["positive", "Verdigris"],
  ["negative", "Terracotta"],
];

export default function StyleguidePage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Style guide" kicker="Marble design system" />

      <Slab>
        <SectionLabel className="mb-4">Colour</SectionLabel>
        <div className="grid grid-cols-5 gap-3">
          {SWATCHES.map(([token, name]) => (
            <div
              key={token}
              className="border-vein overflow-hidden rounded-lg border"
            >
              <div className="h-14" style={{ background: `var(--${token})` }} />
              <div className="px-2.5 py-2 text-xs">
                <div className="font-medium">{name}</div>
                <div className="text-muted">--{token}</div>
              </div>
            </div>
          ))}
        </div>
      </Slab>

      <Slab>
        <SectionLabel className="mb-4">Type</SectionLabel>
        <p className="font-serif text-6xl leading-none font-semibold tracking-tight">
          Carve the statue
        </p>
        <p className="mt-3 font-serif text-3xl italic">
          I saw the angel in the marble
        </p>
        <p className="small-caps-label text-muted mt-4 text-lg">
          Section label in small caps
        </p>
        <p className="mt-3 max-w-2xl">
          Body text is Inter with tabular figures, so numbers line up: 1,234.5
          lb · 88.0 kg · 7:42 /mi. Muted text
          <span className="text-muted"> looks like this</span>, and gold is kept
          for <span className="text-accent-text">PRs and the David tier</span>.
        </p>
      </Slab>

      <div className="grid grid-cols-2 gap-8">
        <Slab>
          <SectionLabel className="mb-4">Buttons</SectionLabel>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary">Bring the marble</Button>
            <Button>Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button disabled>Disabled</Button>
          </div>
        </Slab>
        <Slab>
          <SectionLabel className="mb-4">
            Units (click a unit to flip it)
          </SectionLabel>
          <ul className="grid grid-cols-2 gap-y-2 text-lg">
            <li>
              Dip: <UnitValue kind="load" si={toSI(55, "lb")} />
            </li>
            <li>
              Pull-up: <UnitValue kind="load" si={toSI(90, "lb")} />
            </li>
            <li>
              Bodyweight: <UnitValue kind="bodyweight" si={75.7} />
            </li>
            <li>
              Height: <UnitValue kind="height" si={1.8} />
            </li>
            <li>
              Run: <UnitValue kind="distance" si={5956.66} />
            </li>
            <li>
              Pace: <UnitValue kind="pace" si={2141.9 / 5956.66} />
            </li>
            <li>
              Climb: <UnitValue kind="elevation" si={42} />
            </li>
            <li>
              Plate target:{" "}
              <UnitValue kind="load" si={toSI(56.4, "lb")} plate />
            </li>
          </ul>
        </Slab>
      </div>

      <Slab>
        <SectionLabel className="mb-4">Tiers</SectionLabel>
        <div className="grid grid-cols-4 gap-x-6 gap-y-5">
          {TIERS.map((t) => (
            <div key={t.id} className="flex flex-col gap-1.5">
              <TierMedallion score={t.min + 7} size="md" showScore />
              <span className="text-muted text-xs">
                {t.min}+ · {t.blurb}
              </span>
            </div>
          ))}
          <div className="flex flex-col gap-1.5">
            <TierMedallion score={null} size="md" />
            <span className="text-muted text-xs">Not enough data</span>
          </div>
        </div>
        <div className="border-vein mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-5">
          <span className="text-muted text-sm">Divisions</span>
          {[60, 66, 71].map((s) => (
            <TierMedallion key={s} score={s} size="sm" />
          ))}
          <span className="text-muted text-sm">Sizes</span>
          <TierMedallion score={93} size="sm" showName={false} />
          <TierMedallion score={93} size="md" showName={false} />
          <TierMedallion score={93} size="lg" showName={false} />
        </div>
      </Slab>

      <Slab>
        <SectionLabel className="mb-2">Body map</SectionLabel>
        <p className="text-muted mb-4 text-sm">
          Demo scores across every tier. Hover, tab or click a muscle.
        </p>
        <BodyMapDemo />
      </Slab>

      <Slab>
        <SectionLabel className="mb-4">Icons</SectionLabel>
        <div className="text-muted flex gap-5">
          {Object.entries(Icons).map(([name, Icon]) => (
            <span key={name} title={name}>
              <Icon />
            </span>
          ))}
        </div>
      </Slab>

      <EmptyState title="Your statue starts here">
        <p>Empty state: the uncarved block, waiting for its first import.</p>
      </EmptyState>
    </div>
  );
}
