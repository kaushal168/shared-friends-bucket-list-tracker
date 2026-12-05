import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { AppUser } from "./types";

export const SESSION_COOKIE_NAME = "orbit_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSecretKey(overrideSecret?: string): Uint8Array {
  const raw = overrideSecret ?? process.env.SESSION_SECRET;
  if (!raw || raw.length < 16) {
    throw new Error("SESSION_SECRET must be configured (at least 16 chars).");
  }
  return new TextEncoder().encode(raw);
}

export async function createSessionToken(
  user: AppUser,
  overrideSecret?: string
): Promise<string> {
  const key = getSecretKey(overrideSecret);
  return new SignJWT({ user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key);
}

export async function verifySessionToken(
  token: string | undefined,
  overrideSecret?: string
): Promise<AppUser | null> {
  if (!token) return null;
  try {
    const key = getSecretKey(overrideSecret);
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (payload.user === "user1" || payload.user === "user2") {
      return payload.user;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getCurrentSessionUser(): Promise<AppUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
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
