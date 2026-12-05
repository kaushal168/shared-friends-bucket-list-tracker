#!/usr/bin/env node
import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, keyLen: 64 };

function hashPasscode(passcode) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(passcode, salt, SCRYPT_PARAMS.keyLen, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
  }).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  const arg = process.argv[2];
  if (arg && arg.trim().length > 0) {
    console.log(hashPasscode(arg.trim()));
    return;
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

  try {
    const user1 = (await ask("Enter passcode for User 1 (leave blank to skip): ")).trim();
    const user2 = (await ask("Enter passcode for User 2 (leave blank to skip): ")).trim();
    const sessionSecret = randomBytes(32).toString("hex");

    console.log("\nCopy these into your .env.local and Vercel Environment Variables:\n");
    if (user1) console.log(`USER1_PASSCODE_HASH="${hashPasscode(user1)}"`);
    if (user2) console.log(`USER2_PASSCODE_HASH="${hashPasscode(user2)}"`);
    console.log(`SESSION_SECRET="${sessionSecret}"\n`);
  } finally {
    rl.close();
  }
}

main();
