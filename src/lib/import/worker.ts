// Import Web Worker (SPEC FR-IMP-02): parsing and storing happen off the main thread.
// Protocol: in {type:"start", files: File[]} | {type:"cancel"}; out progress / done / error messages.
import { openDb } from "@/lib/db/db";
import { runImport, type Progress } from "./pipeline";
import type { ImportReport } from "@/lib/db/types";

export type WorkerIn =
  { type: "start"; files: File[]; dbName: string } | { type: "cancel" };
export type WorkerOut =
  | { type: "progress"; progress: Progress }
  | { type: "done"; report: ImportReport }
  | { type: "error"; message: string };

const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);
let cancelled = false;

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  if (msg.type === "cancel") {
    cancelled = true;
    return;
  }
  cancelled = false;
  let last = 0;
  try {
    const report = await runImport(
      openDb(msg.dbName),
      msg.files.map((f) => ({
        name: f.name,
        bytes: async () => new Uint8Array(await f.arrayBuffer()),
      })),
      {
        isCancelled: () => cancelled,
        onProgress: (progress) => {
          const now = performance.now();
          // Throttle: at most ~20 updates a second, but always send the final count.
          if (now - last > 50 || progress.done === progress.total) {
            last = now;
            post({ type: "progress", progress });
          }
        },
      },
    );
    post({ type: "done", report });
  } catch (err) {
    post({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
