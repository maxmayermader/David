"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ImportReport } from "@/lib/db/types";
import { dbNameFor, getMode } from "@/lib/library/library";
import type { Progress } from "@/lib/import/pipeline";
import type { WorkerIn, WorkerOut } from "@/lib/import/worker";

export type ImportState =
  | { phase: "idle" }
  | { phase: "running"; progress: Progress; cancelling: boolean }
  | { phase: "done"; report: ImportReport }
  | { phase: "error"; message: string };

const EMPTY: Progress = {
  done: 0,
  total: 0,
  added: 0,
  merged: 0,
  duplicates: 0,
  failed: 0,
};

export function useImport() {
  const [state, setState] = useState<ImportState>({ phase: "idle" });
  const worker = useRef<Worker | null>(null);

  useEffect(() => () => worker.current?.terminate(), []);

  const start = useCallback((files: File[]) => {
    if (!files.length) return;
    // Ask the browser not to evict our data under storage pressure (NFR-04).
    navigator.storage?.persist?.().catch(() => {});
    worker.current?.terminate();
    const w = new Worker(
      new URL("../../lib/import/worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.current = w;
    setState({ phase: "running", progress: EMPTY, cancelling: false });
    w.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === "progress")
        setState((s) => ({
          phase: "running",
          progress: m.progress,
          cancelling: s.phase === "running" && s.cancelling,
        }));
      else if (m.type === "done") {
        setState({ phase: "done", report: m.report });
        w.terminate();
      } else {
        setState({ phase: "error", message: m.message });
        w.terminate();
      }
    };
    w.onerror = (e) =>
      setState({
        phase: "error",
        message: e.message || "The import worker crashed",
      });
    w.postMessage({
      type: "start",
      files,
      dbName: dbNameFor(getMode()),
    } satisfies WorkerIn);
  }, []);

  const cancel = useCallback(() => {
    worker.current?.postMessage({ type: "cancel" } satisfies WorkerIn);
    setState((s) => (s.phase === "running" ? { ...s, cancelling: true } : s));
  }, []);

  const reset = useCallback(() => setState({ phase: "idle" }), []);

  return { state, start, cancel, reset };
}
