import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import {
  addBodyweight,
  getProfile,
  saveProfile,
  suggestionFromHint,
} from "./profile";

it("saves the profile in pieces (FR-PRO-01)", async () => {
  const db = openDb(`t-${Math.random()}`);
  expect(await getProfile(db)).toEqual({});
  await saveProfile(db, { sex: "male" });
  await saveProfile(db, { birthYear: 1998 });
  expect(await getProfile(db)).toEqual({ sex: "male", birthYear: 1998 });
  await addBodyweight(db, "2026-12-29", 76);
  expect((await db.bodyweight.toArray())[0]).toMatchObject({
    date: "2026-12-29",
    kg: 76,
    source: "manual",
  });
});

it("suggests only what's missing from the watch's profile", () => {
  expect(suggestionFromHint({}, { heightM: 1.8, gender: "male" })).toEqual({
    heightM: 1.8,
    sex: "male",
  });
  expect(
    suggestionFromHint(
      { heightM: 1.75 },
      { heightM: 1.8, gender: "unspecified" },
    ),
  ).toEqual({});
});
