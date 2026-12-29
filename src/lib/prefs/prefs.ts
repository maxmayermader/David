"use client";
// Display preferences (theme + unit per measurement kind), kept in localStorage.
// Server render and hydration use the defaults; the stored values apply right after (useSyncExternalStore).
// The theme itself is applied before first paint by the inline script in app/layout.tsx.
import { useSyncExternalStore } from "react";
import {
  DEFAULT_UNIT_PREFS,
  type MeasureKind,
  type UnitOf,
  type UnitPrefs,
} from "@/lib/units/units";

export type Theme = "light" | "dark";
import { THEME_KEY } from "./theme-script";
export { THEME_KEY };
const UNITS_KEY = "thedavid-units";
const POPULATION_KEY = "thedavid-population";
/** FR-RAT-07: off by default. */
export type PopulationPref = "off" | "lifters" | "everyone";

export interface Prefs {
  theme: Theme;
  units: UnitPrefs;
  population: PopulationPref;
}

const SERVER_PREFS: Prefs = {
  theme: "light",
  units: DEFAULT_UNIT_PREFS,
  population: "off",
};
let cache: Prefs | null = null;
const listeners = new Set<() => void>();

function read(): Prefs {
  if (cache) return cache;
  let theme: Theme = "light";
  let units = DEFAULT_UNIT_PREFS;
  let population: PopulationPref = "off";
  try {
    const t = document.documentElement.getAttribute("data-theme");
    if (t === "dark" || t === "light") theme = t;
    const raw = localStorage.getItem(UNITS_KEY);
    if (raw) units = { ...DEFAULT_UNIT_PREFS, ...JSON.parse(raw) };
    const p = localStorage.getItem(POPULATION_KEY);
    if (p === "lifters" || p === "everyone") population = p;
  } catch {
    // storage unavailable: keep defaults
  }
  cache = { theme, units, population };
  return cache;
}

function emit(next: Prefs) {
  cache = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === UNITS_KEY ||
      e.key === THEME_KEY ||
      e.key === POPULATION_KEY
    ) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, read, () => SERVER_PREFS);
}

export function setTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
  emit({ ...read(), theme });
}

export function setUnit<K extends MeasureKind>(kind: K, unit: UnitOf<K>) {
  const units = { ...read().units, [kind]: unit };
  try {
    localStorage.setItem(UNITS_KEY, JSON.stringify(units));
  } catch {}
  emit({ ...read(), units });
}

export function setPopulation(population: PopulationPref) {
  try {
    localStorage.setItem(POPULATION_KEY, population);
  } catch {}
  emit({ ...read(), population });
}

export { THEME_SCRIPT } from "./theme-script";
