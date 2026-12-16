import { NextResponse } from "next/server";
import { getAppMode } from "@/lib/app-mode";
import { getCurrentSession } from "@/lib/session";
import {
  isCuriosityTopic,
  sanitizeText,
  sanitizeUrl,
  stripEmdashes,
} from "@/lib/validation";

function isPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }

  const ipv4Match = lower.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!ipv4Match) return false;
  const [, a, b] = ipv4Match.map(Number);
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

async function fetchPublicExcerpt(url: string): Promise<string | null> {
  try {
    const parsed = new URL(url);
    if (isPrivateHost(parsed.hostname)) return null;

    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "OrbitCuriosityReader/1.0" },
    });
    if (!res.ok) return null;

    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return null;
    }

    const raw = (await res.text()).slice(0, 120_000);
    const cleaned = raw
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return cleaned.slice(0, 3500) || null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (getAppMode() !== "single") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user !== "user1") {
    return NextResponse.json(
      { error: "Only User 1 can use Magic Expand." },
      { status: 403 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured yet. You can fill in Title & Story manually anytime.",
      },
      { status: 503 }
    );
  }

  let body: { input?: unknown; sourceUrl?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawInput = sanitizeText(body.input, 1000);
  const directUrl = sanitizeUrl(body.sourceUrl) ?? sanitizeUrl(rawInput);
  if (!rawInput && !directUrl) {
    return NextResponse.json(
      { error: "Paste a link or rough 1-liner first." },
      { status: 400 }
    );
  }

  const excerpt = directUrl ? await fetchPublicExcerpt(directUrl) : null;
  const userContent = [
    rawInput ? `User rough note or topic: ${rawInput}` : "",
    directUrl ? `Source URL: ${directUrl}` : "",
    excerpt ? `Page text excerpt:\n${excerpt}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const systemPrompt = [
    "You turn interesting real-world stories, AI/tech explainers, medical discoveries, math mysteries, surreal places, food origins, word etymologies, and extraordinary modern/cultural history into short cards.",
    "STRICT TASTE RULES: Zero self-help or 'put your phone down / slow reading' wellness sermons. Zero elementary school animal trivia. Avoid old 1800s/1900s discovery textbooks or nationalist trivia, and avoid random Western sports trivia.",
    "Write in crisp conversational English like sharing something wild over coffee. Zero textbook jargon, NEVER use emdashes or endashes, zero clickbait.",
    "Return valid JSON ONLY with keys: title (catchy 1-2 line hook, max 160 chars), body (3-5 crisp sentences, max 900 chars), topic (exact one of: ai_tech, healthcare, math_ideas, dream_places, origins, true_stories, mind_world).",
  ].join(" ");

  const models = ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite"] as const;
  const retryableStatuses = new Set([408, 429, 500, 502, 503, 504]);
  let payload: {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  } | null = null;
  let lastStatus = 502;

  try {
    outer: for (const model of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12000),
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [{ text: `${systemPrompt}\n\n${userContent}` }],
                },
              ],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.65,
              },
            }),
          }
        );

        if (geminiRes.ok) {
          payload = (await geminiRes.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          break outer;
        }

        lastStatus = geminiRes.status;
        if (geminiRes.status === 404) {
          break; // Try next fallback model
        }
        if (!retryableStatuses.has(geminiRes.status)) {
          break outer;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
    }

    if (!payload) {
      return NextResponse.json(
        {
          error:
            lastStatus === 503 || lastStatus === 429
              ? "Gemini is temporarily busy. Wait a few seconds and click Expand again."
              : "Could not expand right now. Try writing manually.",
        },
        { status: lastStatus === 503 || lastStatus === 429 ? 503 : 502 }
      );
    }

    const rawJsonText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJsonText) {
      return NextResponse.json(
        { error: "No draft returned from AI." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawJsonText) as {
      title?: unknown;
      body?: unknown;
      topic?: unknown;
    };

    const title = stripEmdashes(sanitizeText(parsed.title, 180));
    const expandedBody = stripEmdashes(sanitizeText(parsed.body, 2000));
    const topic = isCuriosityTopic(parsed.topic) ? parsed.topic : "mind_world";

    if (!title || !expandedBody) {
      return NextResponse.json(
        { error: "AI returned an incomplete draft. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      title,
      body: expandedBody,
      topic,
      sourceUrl: directUrl,
    });
  } catch {
    return NextResponse.json(
      { error: "Magic Expand timed out or failed. Try again." },
      { status: 502 }
    );
  }
}
