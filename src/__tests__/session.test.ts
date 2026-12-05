import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  verifySessionPayload,
  verifySessionToken,
} from "@/lib/session";

const TEST_SECRET = "test-session-secret-with-at-least-32-chars";

describe("session JWT helpers", () => {
  it("signs and verifies a valid single-mode user token", async () => {
    const token = await createSessionToken("user2", TEST_SECRET);
    const user = await verifySessionToken(token, TEST_SECRET);
    expect(user).toBe("user2");

    const payload = await verifySessionPayload(token, TEST_SECRET);
    expect(payload).toEqual({
      user: "user2",
      mode: "single",
      roomId: null,
      roomSlug: undefined,
    });
  });

  it("signs and verifies a multi-mode room session payload", async () => {
    const token = await createSessionToken(
      {
        user: "user1",
        mode: "multi",
        roomId: 42,
        roomSlug: "velvet-comet-42",
      },
      TEST_SECRET,
    );

    const payload = await verifySessionPayload(token, TEST_SECRET);
    expect(payload).toEqual({
      user: "user1",
      mode: "multi",
      roomId: 42,
      roomSlug: "velvet-comet-42",
    });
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
