"use client";
// Says whose data you're looking at whenever it isn't your own imports (FR-DEMO-04, FR-AUTH-03).
import Link from "next/link";
import { Button } from "@/components/marble/primitives";
import { switchLibrary } from "@/lib/library/library";
import { useLibraryMode } from "./useLibraryMode";

export function LibraryBanner() {
  const mode = useLibraryMode();
  if (mode === "local") return null;

  return (
    <div
      data-testid="library-banner"
      className="slab mb-6 flex flex-wrap items-center gap-3 px-5 py-3 print:hidden"
    >
      <p className="flex-1 text-sm">
        {mode === "demo" ? (
          <>
            <strong>Demo data.</strong> Made-up training, not anyone&apos;s.
          </>
        ) : (
          <>
            <strong>Your Garmin library.</strong>{" "}
            <Link href="/owner" className="text-accent-text underline">
              Sync or lock
            </Link>
          </>
        )}
      </p>
      <Button onClick={() => switchLibrary("local")}>
        {mode === "demo" ? "Leave demo" : "Back to this browser's library"}
      </Button>
    </div>
  );
}
