import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { hashClientIp, identifyUserByPasscode } from "@/lib/auth-crypto";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from "@/lib/rate-limit";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/session";

export const runtime = "nodejs";

function extractClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}

export async function POST(request: Request) {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  const user1Hash = process.env.USER1_PASSCODE_HASH?.trim();
  const user2Hash = process.env.USER2_PASSCODE_HASH?.trim();

  if (!sessionSecret || sessionSecret.length < 16 || (!user1Hash && !user2Hash)) {
    return NextResponse.json(
      { error: "Server authentication secrets are not configured yet." },
      { status: 503 }
    );
  }

  let body: { passcode?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const passcode =
    typeof body.passcode === "string" ? body.passcode.trim().slice(0, 128) : "";
  if (!passcode) {
    return NextResponse.json(
      { error: "Passcode is required." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const ipHash = hashClientIp(extractClientIp(request), sessionSecret);

  const limitStatus = await checkRateLimit(db, ipHash);
  if (!limitStatus.allowed) {
    return NextResponse.json(
      {
        error: `Too many tries. Wait ${limitStatus.retryAfterSeconds}s and try again.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limitStatus.retryAfterSeconds) },
      }
    );
  }

  const user = identifyUserByPasscode(passcode, {
    user1: user1Hash,
    user2: user2Hash,
  });

  if (!user) {
    const afterFailure = await recordFailedAttempt(db, ipHash);
    if (!afterFailure.allowed) {
      return NextResponse.json(
        {
          error: `Too many tries. Locked for ${afterFailure.retryAfterSeconds}s.`,
          retryAfterSeconds: afterFailure.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(afterFailure.retryAfterSeconds) },
        }
      );
    }

    return NextResponse.json(
      { error: "That passcode didn't match." },
      { status: 401 }
    );
  }

  await clearRateLimit(db, ipHash);
  await ensureSeeded(db);

  const token = await createSessionToken(user, sessionSecret);
  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
