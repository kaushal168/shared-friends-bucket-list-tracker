import { describe, expect, it } from "vitest";
import { createSessionToken, verifySessionToken } from "@/lib/session";

const TEST_SECRET = "test-session-secret-with-at-least-32-chars";

describe("session JWT helpers", () => {
  it("signs and verifies a valid user token", async () => {
    const token = await createSessionToken("user2", TEST_SECRET);
    const user = await verifySessionToken(token, TEST_SECRET);
    expect(user).toBe("user2");
  });

  it("rejects tampered or wrong-secret tokens", async () => {
    const token = await createSessionToken("user1", TEST_SECRET);
    expect(await verifySessionToken(`${token}tamper`, TEST_SECRET)).toBeNull();
    expect(
      await verifySessionToken(token, "completely-different-secret-key-here")
    ).toBeNull();
    expect(await verifySessionToken(undefined, TEST_SECRET)).toBeNull();
  });
});
