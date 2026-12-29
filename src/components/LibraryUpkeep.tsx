"use client";
// Runs the once-per-catalog-version re-mapping in the background after the app loads (remap.ts `upkeep`).
import { useEffect } from "react";
import { getDb } from "@/lib/db/db";
import { upkeep } from "@/lib/exercises/remap";

export function LibraryUpkeep() {
  useEffect(() => {
    upkeep(getDb()).catch((e) => console.error("Library upkeep failed", e));
  }, []);
  return null;
}
