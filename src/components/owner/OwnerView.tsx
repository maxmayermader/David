"use client";
// Unlock, sync from Garmin, and lock (FR-AUTH-01/03/07). The server decides what's allowed; this only asks.
import { useCallback, useEffect, useState } from "react";
import { Button, Slab } from "@/components/marble/primitives";
import { exportBackup, parseBackup, restoreBackup } from "@/lib/backup/backup";
import { openDb } from "@/lib/db/db";
import { plural } from "@/lib/format";
import { dbNameFor, switchLibrary } from "@/lib/library/library";
import { syncOwner } from "@/lib/owner/sync";

type Session = { configured: boolean; unlocked: boolean };

const WRONG: Record<number, string> = {
  401: "That didn't unlock it.",
  429: "Too many attempts. Wait 15 minutes.",
};

export function OwnerView() {
  const [session, setSession] = useState<Session | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string }>();

  const refresh = useCallback(async () => {
    const res = await fetch("/api/owner/session");
    setSession(
      res.ok ? await res.json() : { configured: false, unlocked: false },
    );
  }, []);
  useEffect(() => {
    let live = true;
    fetch("/api/owner/session")
      .then((r) => r.json())
      .then((s: Session) => live && setSession(s))
      .catch(() => live && setSession({ configured: false, unlocked: false }));
    return () => {
      live = false;
    };
  }, []);

  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    try {
      const text = await fn();
      if (text) setMessage({ error: false, text });
    } catch (e) {
      setMessage({
        error: true,
        text: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusy(false);
    }
  };

  const unlock = () =>
    run(async () => {
      setMessage(undefined);
      const res = await fetch("/api/owner/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      if (!res.ok)
        throw new Error(WRONG[res.status] ?? "Unlocking isn't available.");
      setPassword("");
      await refresh();
    });

  /** Run against the owner database, whichever library is on screen. */
  const withOwnerDb = async <T,>(
    fn: (db: ReturnType<typeof openDb>) => Promise<T>,
  ) => {
    const db = openDb(dbNameFor("owner"));
    try {
      return await fn(db);
    } finally {
      db.close();
    }
  };

  const sync = () =>
    run(async () => {
      setMessage({ error: false, text: "Asking Garmin…" });
      const r = await withOwnerDb((db) =>
        syncOwner(db, {
          onProgress: (done, total) =>
            setMessage({
              error: false,
              text: `Fetching ${done} of ${plural(total, "new activity", "new activities")}…`,
            }),
        }),
      );
      return `Synced: ${plural(r.added, "new activity", "new activities")}${r.weights ? `, ${plural(r.weights, "weigh-in")}` : ""}${r.failed ? `, ${r.failed} couldn't be read` : ""}.${r.weights === undefined ? " Garmin didn't send your weigh-ins." : ""}`;
    });

  const bringOver = () =>
    run(async () => {
      const local = openDb(dbNameFor("local"));
      try {
        const backup = parseBackup(JSON.stringify(await exportBackup(local)));
        const r = await withOwnerDb((db) => restoreBackup(db, backup));
        return `Copied your profile, bodyweight, rules and ${plural(r.activitiesAdded, "new activity", "new activities")}.`;
      } finally {
        local.close();
      }
    });

  const lock = () =>
    run(async () => {
      await fetch("/api/owner/logout", { method: "POST" });
      switchLibrary("local", "/owner");
    });

  if (!session) return <Slab className="max-w-xl">Checking…</Slab>;

  return (
    <Slab className="flex max-w-xl flex-col gap-4">
      {!session.configured ? (
        <p className="text-muted">
          Owner access isn&apos;t set up on this server. Add your Garmin key to{" "}
          <code>.env</code>, run <code>pnpm owner-password</code> and restart.
        </p>
      ) : !session.unlocked ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            unlock();
          }}
        >
          <label className="flex flex-col gap-1 text-sm font-medium">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="border-vein bg-surface rounded-lg border px-3 py-2"
            />
          </label>
          <Button type="submit" variant="primary" disabled={busy}>
            Unlock
          </Button>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" disabled={busy} onClick={sync}>
              Sync from Garmin
            </Button>
            <Button disabled={busy} onClick={() => switchLibrary("owner")}>
              Open my stats
            </Button>
            <Button variant="ghost" disabled={busy} onClick={lock}>
              Lock
            </Button>
          </div>
          <Button variant="ghost" disabled={busy} onClick={bringOver}>
            Copy this browser&apos;s library into my stats
          </Button>
        </>
      )}
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? "text-negative" : "text-muted"}`}
        >
          {message.text}
        </p>
      )}
      <p className="text-muted text-xs">
        Unlocking sends your password to this server. Syncing passes your Garmin
        data through it without storing it, and keeps the result in this
        browser. Locking ends the session but leaves that copy here, so
        don&apos;t unlock on a shared computer.
      </p>
    </Slab>
  );
}
