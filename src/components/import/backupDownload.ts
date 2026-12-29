"use client";
import { backupFileName, exportBackup } from "@/lib/backup/backup";
import { getDb } from "@/lib/db/db";

/** Build a backup in the browser and save it as a file (nothing is uploaded). */
export async function downloadBackup(): Promise<void> {
  const backup = await exportBackup(getDb());
  const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = backupFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
