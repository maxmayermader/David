import { describe, expect, it } from "vitest";
import {
  createLimiter,
  createSession,
  hashPassword,
  verifyPassword,
  verifySession,
} from "./auth";

const SECRET = "s".repeat(32);

describe("owner password (FR-AUTH-02/04)", () => {
  it("verifies only the right password, against a salted hash", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash).not.toContain("correct");
    expect(hash).not.toContain("$"); // .env files expand "$"
    expect(await hashPassword("correct horse battery")).not.toBe(hash);
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("correct horse batterx", hash)).toBe(false);
    expect(await verifyPassword("anything at all", "garbage")).toBe(false);
  });

  it("refuses short passwords", async () => {
    await expect(hashPassword("ab")).rejects.toThrow(/3/);
  });
});

describe("session (FR-AUTH-03)", () => {
  it("accepts its own token until it expires", () => {
    const token = createSession(SECRET, 1_000);
    expect(verifySession(token, SECRET, 2_000)).toBe(true);
    expect(verifySession(token, SECRET, 1_000 + 31 * 86_400_000)).toBe(false);
  });

  it("rejects tampering, another secret and junk", () => {
    const token = createSession(SECRET, 1_000);
    const [exp, mac] = token.split(".");
    expect(verifySession(`${Number(exp) + 1}.${mac}`, SECRET, 2_000)).toBe(
      false,
    );
    expect(verifySession(token, "t".repeat(32), 2_000)).toBe(false);
    expect(verifySession("junk", SECRET, 2_000)).toBe(false);
    expect(verifySession(undefined, SECRET, 2_000)).toBe(false);
  });
});

describe("rate limit (FR-AUTH-04)", () => {
  it("allows 5 attempts per 15 minutes per address", () => {
    const allow = createLimiter();
    for (let i = 0; i < 5; i++) expect(allow("a", i)).toBe(true);
    expect(allow("a", 6)).toBe(false);
    expect(allow("b", 6)).toBe(true);
    expect(allow("a", 15 * 60_000 + 7)).toBe(true);
  });
});
