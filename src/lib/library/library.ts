// Which library this browser is showing (FR-DEMO-03, FR-AUTH-07). Each has its own IndexedDB database,
// so demo data and the owner's synced data can never mix with your imported library.
export type LibraryMode = "local" | "demo" | "owner";

export const LIBRARY_KEY = "david-library";

const DB_NAMES: Record<LibraryMode, string> = {
  local: "the-david",
  demo: "the-david-demo",
  owner: "the-david-owner",
};

export const dbNameFor = (mode: LibraryMode): string => DB_NAMES[mode];

/** "local" wherever there is no localStorage (server, worker, tests). */
export function getMode(): LibraryMode {
  try {
    const m = localStorage.getItem(LIBRARY_KEY);
    return m === "demo" || m === "owner" ? m : "local";
  } catch {
    return "local";
  }
}

/** Switch and reload, so every open database handle and query starts again. */
export function switchLibrary(mode: LibraryMode, to = "/"): void {
  if (mode === "local") localStorage.removeItem(LIBRARY_KEY);
  else localStorage.setItem(LIBRARY_KEY, mode);
  window.location.assign(to);
}
