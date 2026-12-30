"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Button } from "@/components/marble/primitives";
import { getDb } from "@/lib/db/db";
import type { RemapRule } from "@/lib/db/types";
import { describeMatch, exerciseLabel } from "@/lib/exercises/describe";
import { deleteRule, previewRule, saveRule } from "@/lib/exercises/remap";
import { plural } from "@/lib/format";
import type { Library } from "./useLibrary";

export function RulesList({
  library,
  onEdit,
}: {
  library: Library;
  onEdit: (r: RemapRule) => void;
}) {
  const rules = useLiveQuery(() => getDb().rules.toArray());
  const [confirming, setConfirming] = useState<{
    id: string;
    sets: number;
  } | null>(null);
  if (!rules) return null;
  const sorted = [...rules].sort(
    (a, b) => b.priority - a.priority || a.createdAt.localeCompare(b.createdAt),
  );
  if (!sorted.length)
    return <p className="text-muted text-sm">No rules yet.</p>;

  return (
    <ul className="divide-vein flex flex-col divide-y" data-testid="rules-list">
      {sorted.map((r) => {
        const ex = library.byKey.get(r.target.exerciseKey);
        return (
          <li
            key={r.id}
            className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-3 ${r.enabled ? "" : "opacity-55"}`}
          >
            <label
              className="flex items-center"
              title={r.enabled ? "Turn off" : "Turn on"}
            >
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={(e) =>
                  saveRule(getDb(), { ...r, enabled: e.target.checked })
                }
                aria-label={`Rule ${r.enabled ? "on" : "off"}`}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
            <div className="min-w-0 flex-1 basis-[70%] text-sm sm:basis-0">
              <span>{describeMatch(r.match).join(" · ")}</span>
              <span className="text-muted mx-2">→</span>
              <strong className="font-medium">
                {ex
                  ? exerciseLabel(ex, r.target.level)
                  : `Missing exercise (${r.target.exerciseKey})`}
              </strong>
              {r.builtIn && (
                <span className="border-vein text-muted ml-2 rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap">
                  built-in
                </span>
              )}
            </div>
            <div className="ml-auto flex items-center gap-1">
              {confirming?.id === r.id ? (
                <>
                  <span className="text-muted text-xs">
                    {confirming.sets
                      ? `Re-maps ${plural(confirming.sets, "set")}.`
                      : "No sets change."}
                  </span>
                  <Button
                    variant="ghost"
                    className="text-negative px-2 py-1"
                    onClick={async () => {
                      await deleteRule(getDb(), r.id);
                      setConfirming(null);
                    }}
                  >
                    Delete
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 py-1"
                    onClick={() => setConfirming(null)}
                  >
                    Keep
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    className="px-2 py-1"
                    onClick={() => onEdit(r)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 py-1"
                    onClick={async () =>
                      setConfirming({
                        id: r.id,
                        sets: (
                          await previewRule(getDb(), r, { deleting: true })
                        ).sets,
                      })
                    }
                  >
                    Delete
                  </Button>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
