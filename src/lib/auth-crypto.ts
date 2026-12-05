import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { AppUser } from "./types";

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, keyLen: 64 } as const;

export function hashPasscode(passcode: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(passcode, salt, SCRYPT_PARAMS.keyLen, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
  }).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasscodeHash(
  passcode: string,
  storedHash: string
): boolean {
  if (!passcode || !storedHash) return false;
  const parts = storedHash.includes(":")
    ? storedHash.split(":")
    : storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (expectedBuf.length !== SCRYPT_PARAMS.keyLen) return false;

    const derivedBuf = scryptSync(passcode, salt, SCRYPT_PARAMS.keyLen, {
      N: SCRYPT_PARAMS.N,
      r: SCRYPT_PARAMS.r,
      p: SCRYPT_PARAMS.p,
    });

    return timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function identifyUserByPasscode(
  passcode: string,
  hashes: { user1?: string; user2?: string }
): AppUser | null {
  const matchesUser1 = hashes.user1
    ? verifyPasscodeHash(passcode, hashes.user1)
    : false;
  const matchesUser2 = hashes.user2
    ? verifyPasscodeHash(passcode, hashes.user2)
    : false;

  if (matchesUser1) return "user1";
  if (matchesUser2) return "user2";
  return null;
}

export function hashClientIp(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex");
}
