// Sets the owner password (FR-AUTH-02): writes its scrypt hash and a session secret to .env.local.
// Run: pnpm owner-password. The password itself is never stored or printed.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { hashPassword } from "../src/lib/server/auth";

async function main() {
  if (!process.stdin.isTTY) throw new Error("Run this in a terminal");
  let hidden = false;
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const ask = (q: string) =>
    new Promise<string>((resolve) => {
      hidden = false;
      rl.question(q, (a) => {
        process.stdout.write("\n");
        resolve(a);
      });
      hidden = true;
    });
  const password = await ask(
    "New owner password (3+ characters; longer is safer): ",
  );
  const again = await ask("Again: ");
  rl.close();
  if (password !== again) throw new Error("They didn't match");

  const file = ".env.local";
  const kept = (existsSync(file) ? readFileSync(file, "utf8") : "")
    .split("\n")
    .filter((l) => l && !/^(OWNER_PASSWORD_HASH|SESSION_SECRET)=/.test(l));
  const lines = [
    ...kept,
    `OWNER_PASSWORD_HASH=${await hashPassword(password)}`,
    `SESSION_SECRET=${randomBytes(32).toString("hex")}`,
  ];
  writeFileSync(file, `${lines.join("\n")}\n`, { mode: 0o600 });
  console.log(`Saved to ${file}. Restart the server to use it.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
