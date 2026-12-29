"use client";
import { useRef, useState, type DragEvent } from "react";
import { IconImport } from "@/components/marble/icons";

const ACCEPT = ".zip,.fit,application/zip";

export function Dropzone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const files = [...e.dataTransfer.files].filter((f) =>
      /\.(zip|fit)$/i.test(f.name),
    );
    if (files.length) onFiles(files);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={`flex flex-col items-center gap-4 rounded-xl border-2 border-dashed px-8 py-14 text-center transition-colors ${
        over ? "border-accent bg-surface-2" : "border-vein"
      }`}
    >
      <span className="border-vein bg-surface-2 text-accent-text flex h-14 w-14 items-center justify-center rounded-full border">
        <IconImport className="h-7 w-7" />
      </span>
      <div>
        <p className="font-serif text-2xl font-semibold">
          Drop your Garmin files here
        </p>
        <p className="text-muted mt-1 text-sm">
          A .zip of .FIT files, single .FIT files, or your full Garmin account
          export.
        </p>
      </div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="bg-accent text-on-accent inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_1px_2px_rgb(0_0_0/0.15)] hover:brightness-105"
      >
        Choose files
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        aria-label="Choose Garmin .zip or .fit files"
        data-testid="import-input"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
      <p className="text-muted max-w-lg text-xs">
        Tip: in Garmin Connect, <em>Export Original</em> keeps your workout
        notes, so exercises logged as stand-ins can be matched later. Files are
        read in this browser and never uploaded.
      </p>
    </div>
  );
}
