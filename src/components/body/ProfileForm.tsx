"use client";
// Profile (FR-PRO-01): sex (for standards), birth year (age adjustment), height. Prefilled from your watch on confirm.
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Field, Input, Segmented } from "@/components/marble/fields";
import { Button } from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import { getDb } from "@/lib/db/db";
import type { Profile } from "@/lib/db/types";
import { usePrefs } from "@/lib/prefs/prefs";
import {
  FIT_HINT_KEY,
  getProfile,
  saveProfile,
  suggestionFromHint,
} from "@/lib/profile/profile";
import { fromSI, toSI } from "@/lib/units/units";

function HeightInput({
  heightM,
  onChange,
}: {
  heightM?: number;
  onChange: (m: number | undefined) => void;
}) {
  const { units } = usePrefs();
  if (units.height === "cm") {
    return (
      <Field label="Height (cm)">
        <Input
          type="number"
          inputMode="decimal"
          min={100}
          max={250}
          defaultValue={heightM ? Math.round(fromSI(heightM, "cm")) : ""}
          key={`cm-${heightM}`}
          onBlur={(e) =>
            onChange(
              e.target.value ? toSI(Number(e.target.value), "cm") : undefined,
            )
          }
        />
      </Field>
    );
  }
  const inches = heightM ? Math.round(fromSI(heightM, "ftin")) : undefined;
  const ft = inches !== undefined ? Math.floor(inches / 12) : "";
  const inch = inches !== undefined ? inches % 12 : "";
  const commit = (form: HTMLElement) => {
    const f = Number(
      (form.querySelector("[name=ft]") as HTMLInputElement).value || 0,
    );
    const i = Number(
      (form.querySelector("[name=in]") as HTMLInputElement).value || 0,
    );
    onChange(f || i ? toSI(f * 12 + i, "ftin") : undefined);
  };
  return (
    <fieldset
      className="flex flex-col gap-1 text-sm"
      onBlur={(e) => commit(e.currentTarget)}
    >
      <legend className="mb-1 font-medium">Height</legend>
      <div className="flex items-center gap-2" key={`ftin-${heightM}`}>
        <Input
          name="ft"
          type="number"
          min={3}
          max={8}
          defaultValue={ft}
          aria-label="Feet"
          className="w-20"
        />
        <span className="text-muted">ft</span>
        <Input
          name="in"
          type="number"
          min={0}
          max={11}
          defaultValue={inch}
          aria-label="Inches"
          className="w-20"
        />
        <span className="text-muted">in</span>
      </div>
    </fieldset>
  );
}

export function ProfileForm() {
  const data = useLiveQuery(async () => {
    const db = getDb();
    return {
      profile: await getProfile(db),
      hint: (await db.meta.get(FIT_HINT_KEY))?.value as
        { heightM?: number; gender?: string } | undefined,
    };
  });
  const [saved, setSaved] = useState(false);
  if (!data) return <p className="text-muted text-sm">Loading…</p>;
  const { profile, hint } = data;
  const suggestion = suggestionFromHint(profile, hint);
  const save = async (patch: Partial<Profile>) => {
    await saveProfile(getDb(), patch);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };
  const thisYear = new Date().getFullYear();

  return (
    <div className="flex flex-col gap-5">
      {Object.keys(suggestion).length > 0 && (
        <div className="border-accent/50 bg-surface-2 flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 text-sm">
          <span>
            Your Garmin profile says{" "}
            {suggestion.sex && <strong>{suggestion.sex}</strong>}
            {suggestion.sex && suggestion.heightM && ", "}
            {suggestion.heightM && (
              <strong>
                <UnitValue kind="height" si={suggestion.heightM} />
              </strong>
            )}
            .
          </span>
          <Button
            variant="primary"
            className="ml-auto py-1.5"
            onClick={() => save(suggestion)}
          >
            Use these
          </Button>
        </div>
      )}
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Sex</span>
        <div>
          <Segmented
            label="Sex"
            value={profile.sex}
            onChange={(sex) => save({ sex })}
            options={[
              { value: "male", label: "Male" },
              { value: "female", label: "Female" },
            ]}
          />
        </div>
        <span className="text-muted text-xs">
          Picks which strength standards you&apos;re compared with.
        </span>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Birth year"
          hint="Ratings adjust for age under 23 and over 40."
        >
          <Input
            type="number"
            min={1920}
            max={thisYear - 10}
            defaultValue={profile.birthYear ?? ""}
            key={`by-${profile.birthYear}`}
            onBlur={(e) => {
              const v = Number(e.target.value);
              if (!e.target.value) save({ birthYear: undefined });
              else if (v >= 1920 && v <= thisYear - 10) save({ birthYear: v });
            }}
          />
        </Field>
        <HeightInput
          heightM={profile.heightM}
          onChange={(heightM) => save({ heightM })}
        />
      </div>
      <p className="text-positive h-4 text-xs" role="status">
        {saved ? "Saved." : ""}
      </p>
    </div>
  );
}
