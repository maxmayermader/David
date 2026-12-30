"use client";
import { useSyncExternalStore } from "react";
import { getMode, type LibraryMode } from "@/lib/library/library";

const never = () => () => {};

/** "local" while prerendering; the real mode once in the browser. A switch reloads the page. */
export const useLibraryMode = (): LibraryMode =>
  useSyncExternalStore(never, getMode, () => "local");
