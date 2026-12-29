"use client";
import { Button, Slab } from "@/components/marble/primitives";
import { ChiselProgress } from "./ChiselProgress";
import { Dropzone } from "./Dropzone";
import { ImportReportView } from "./ImportReportView";
import { LibrarySummary } from "./LibrarySummary";
import { useImport } from "./useImport";

export function ImportView() {
  const { state, start, cancel, reset } = useImport();
  return (
    <div className="flex flex-col gap-6">
      <LibrarySummary />
      <Slab>
        {state.phase === "idle" && <Dropzone onFiles={start} />}
        {state.phase === "running" && (
          <div className="flex flex-col items-center">
            <ChiselProgress
              progress={state.progress}
              cancelling={state.cancelling}
            />
            <Button
              variant="ghost"
              onClick={cancel}
              disabled={state.cancelling}
            >
              Stop
            </Button>
          </div>
        )}
        {state.phase === "done" && (
          <ImportReportView report={state.report} onAgain={reset} />
        )}
        {state.phase === "error" && (
          <div className="flex flex-col items-start gap-3" role="alert">
            <h2 className="text-negative font-serif text-3xl font-semibold">
              The import stopped
            </h2>
            <p className="text-muted">{state.message}</p>
            <Button onClick={reset}>Try again</Button>
          </div>
        )}
      </Slab>
    </div>
  );
}
