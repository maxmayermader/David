"use client";
import { openDb } from "@/lib/db/db";
import { dbNameFor, switchLibrary } from "@/lib/library/library";
import { todayLocal } from "@/components/marble/fields";

/** Build a fresh demo in its own database, then show it (FR-DEMO-01/03). */
export async function enterDemo(): Promise<void> {
  // Loaded on demand: the generator carries the FIT encoder.
  const { seedDemo } = await import("@/lib/demo/demo");
  const db = openDb(dbNameFor("demo"));
  try {
    await seedDemo(db, todayLocal());
  } finally {
    db.close();
  }
  switchLibrary("demo");
}
