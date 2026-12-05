import { describe, expect, it } from "vitest";
import {
  hashClientIp,
  hashPasscode,
  identifyUserByPasscode,
  verifyPasscodeHash,
} from "@/lib/auth-crypto";

describe("auth-crypto", () => {
  it("hashes and verifies passcodes using scrypt", () => {
    const hash = hashPasscode("aurora-42");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyPasscodeHash("aurora-42", hash)).toBe(true);
    expect(verifyPasscodeHash("wrong-pass", hash)).toBe(false);
    expect(verifyPasscodeHash("aurora-42", "invalid-format")).toBe(false);
  });

  it("identifies user1 or user2 from separate passcode hashes", () => {
    const user1 = hashPasscode("user1-secret");
    const user2 = hashPasscode("user2-secret");

    expect(
      identifyUserByPasscode("user1-secret", { user1, user2 })
    ).toBe("user1");
    expect(
      identifyUserByPasscode("user2-secret", { user1, user2 })
    ).toBe("user2");
    expect(identifyUserByPasscode("nope", { user1, user2 })).toBeNull();
  });

  it("hashes client IPs deterministically with HMAC-SHA256", () => {
    const a = hashClientIp("203.0.113.5", "my-super-secret-key");
    const b = hashClientIp("203.0.113.5", "my-super-secret-key");
    const c = hashClientIp("203.0.113.6", "my-super-secret-key");

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain("203.0.113.5");
  });
});
