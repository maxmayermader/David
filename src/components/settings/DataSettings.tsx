"use client";
// Your data (SPEC FR-IMP-08, NFR-04): backup, restore, delete-all, and storage status.
import { useEffect, useRef, useState } from "react";
import { LibrarySummary } from "@/components/import/LibrarySummary";
import { useLibraryMode } from "@/components/library/useLibraryMode";
import { downloadBackup } from "@/components/import/backupDownload";
import { Button } from "@/components/marble/primitives";
import { deleteAllData, parseBackup, restoreBackup } from "@/lib/backup/backup";
import { getDb } from "@/lib/db/db";
import { plural } from "@/lib/format";

function useStorageStatus() {
  const [status, setStatus] = useState<{
    persisted?: boolean;
    usageMb?: number;
  }>({});
  useEffect(() => {
    let live = true;
    (async () => {
      const persisted = await navigator.storage
        ?.persisted?.()
        .catch(() => undefined);
      const est = await navigator.storage?.estimate?.().catch(() => undefined);
      if (live)
        setStatus({
          persisted,
          usageMb: est?.usage !== undefined ? est.usage / 1e6 : undefined,
        });
    })();
    return () => {
      live = false;
    };
  }, []);
  return status;
}

export function DataSettings() {
  const storage = useStorageStatus();
  const mode = useLibraryMode();
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ tone: "ok", text: await fn() });
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusy(false);
    }
  };

  if (mode === "demo")
    return (
      <p className="text-muted text-sm">
        You&apos;re in the demo. Leave it to back up, restore or delete your own
        data.
      </p>
    );

  return (
    <div className="flex flex-col gap-5">
      <LibrarySummary />
      <p className="text-muted text-sm">
        Everything is stored in this browser only
        {storage.usageMb !== undefined && (
          <> ({storage.usageMb.toFixed(1)} MB)</>
        )}
        .{" "}
        {storage.persisted === true &&
          "The browser has agreed to keep it even when space runs low."}
        {storage.persisted === false &&
          "The browser may clear it if space runs low, so keep a backup."}
      </p>

      <div className="flex flex-wrap gap-3">
        <Button
          variant="primary"
          disabled={busy}
          onClick={() =>
            run(async () => (await downloadBackup(), "Backup downloaded."))
          }
        >
          Download a backup
        </Button>
        <Button disabled={busy} onClick={() => fileInput.current?.click()}>
          Restore from a backup
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label="Choose a backup file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            run(async () => {
              const r = await restoreBackup(
                getDb(),
                parseBackup(await f.text()),
              );
              return `Restored: ${plural(r.activitiesAdded, "new activity", "new activities")}, ${plural(r.setsAdded, "new set")}${r.setsUpdated ? `, ${plural(r.setsUpdated, "edited set")} updated` : ""}.`;
            });
          }}
        />
        <Button
          variant="ghost"
          disabled={busy}
          className="text-negative hover:text-negative ml-auto"
          onClick={() => dialog.current?.showModal()}
        >
          Delete all my data
        </Button>
      </div>

      {message && (
        <p
          role="status"
          className={`text-sm ${message.tone === "error" ? "text-negative" : "text-positive"}`}
        >
          {message.text}
        </p>
      )}

      <dialog
        ref={dialog}
        className="slab text-ink m-auto max-w-md p-6 backdrop:bg-black/40"
      >
        <h3 className="font-serif text-2xl font-semibold">
          Delete everything?
        </h3>
        <p className="text-muted mt-2 text-sm">
          This permanently removes every imported workout, set, run and
          bodyweight entry from this browser. It can&apos;t be undone unless you
          have a backup file.
        </p>
        <form method="dialog" className="mt-6 flex justify-end gap-3">
          <Button type="submit">Keep my data</Button>
          <Button
            type="button"
            className="border-negative text-negative hover:bg-negative/10 border"
            onClick={() => {
              dialog.current?.close();
              run(
                async () => (
                  await deleteAllData(getDb()),
                  "All data deleted from this browser."
                ),
              );
            }}
          >
            Delete everything
          </Button>
        </form>
      </dialog>
    </div>
  );
}
