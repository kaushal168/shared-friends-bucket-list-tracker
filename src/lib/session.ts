import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getAppMode, type AppMode } from "./app-mode";
import type { AppUser } from "./types";

export const SESSION_COOKIE_NAME = "orbit_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SessionData {
  user: AppUser;
  mode: AppMode;
  roomId: number | null;
  roomSlug?: string;
}

function getSecretKey(overrideSecret?: string): Uint8Array {
  const raw = overrideSecret ?? process.env.SESSION_SECRET;
  if (!raw || raw.length < 16) {
    throw new Error("SESSION_SECRET must be configured (at least 16 chars).");
  }
  return new TextEncoder().encode(raw);
}

export async function createSessionToken(
  input: AppUser | SessionData,
  overrideSecret?: string
): Promise<string> {
  const key = getSecretKey(overrideSecret);
  const payload: SessionData =
    typeof input === "string"
      ? { user: input, mode: "single", roomId: null }
      : input;

  return new SignJWT({
    user: payload.user,
    mode: payload.mode,
    roomId: payload.roomId,
    roomSlug: payload.roomSlug,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key);
}

export async function verifySessionPayload(
  token: string | undefined,
  overrideSecret?: string
): Promise<SessionData | null> {
  if (!token) return null;
  try {
    const key = getSecretKey(overrideSecret);
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (payload.user !== "user1" && payload.user !== "user2") {
      return null;
    }

    const mode: AppMode = payload.mode === "multi" ? "multi" : "single";
    if (mode === "multi") {
      if (
        typeof payload.roomId !== "number" ||
        !Number.isInteger(payload.roomId) ||
        payload.roomId <= 0
      ) {
        return null;
      }
      return {
        user: payload.user,
        mode: "multi",
        roomId: payload.roomId,
        roomSlug:
          typeof payload.roomSlug === "string" ? payload.roomSlug : undefined,
      };
    }

    return {
      user: payload.user,
      mode: "single",
      roomId: null,
    };
  } catch {
    return null;
  }
}

export async function verifySessionToken(
  token: string | undefined,
  overrideSecret?: string
): Promise<AppUser | null> {
  const data = await verifySessionPayload(token, overrideSecret);
  return data ? data.user : null;
}

export async function getCurrentSession(): Promise<SessionData | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionPayload(token);
  if (!session) return null;

  const currentMode = getAppMode();
  if (session.mode !== currentMode) {
    return null;
  }

  return session;
}

export async function getCurrentSessionUser(): Promise<AppUser | null> {
  const session = await getCurrentSession();
  return session ? session.user : null;
}

export function getSessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
