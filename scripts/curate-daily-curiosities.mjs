/**
 * Daily Rabbit Hole curator (Phase 2).
 * Pulls high-signal candidates from Wikipedia Featured, Atlas Obscura RSS,
 * Quanta Magazine RSS, and Hacker News (zero Reddit), filters out banned
 * topics, lets Gemini 2.5 Flash pick & translate 2 winners (preserving
 * verified place photos), and posts them to /api/curiosities/ingest.
 */

const BANNED_KEYWORDS = [
  "trump",
  "biden",
  "election",
  "senate",
  "congress",
  "parliament",
  "lawsuit",
  "indict",
  "murder",
  "homicide",
  "massacre",
  "airstrike",
  "hostage",
  "tariff",
  "stock market",
  "crypto",
  "bitcoin",
  "premier league table",
  "transfer window",
  "match thread",
  "box office",
];

const USER_AGENT =
  "OrbitRabbitHoleCurator/1.0 (https://github.com/kaushal168/shared-friends-bucket-list-tracker)";

const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
];

const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

class TransientUpstreamError extends Error {
  constructor(message) {
    super(message);
    this.name = "TransientUpstreamError";
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(res) {
  const raw = res.headers.get("retry-after")?.trim();
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(60_000, Math.round(seconds * 1000));
  }
  const dateMs = Date.parse(raw);
  if (Number.isFinite(dateMs)) {
    return Math.min(60_000, Math.max(0, dateMs - Date.now()));
  }
  return null;
}

function isRetryableNetworkError(err) {
  if (!err || typeof err !== "object") return false;
  const name = err.name ?? "";
  return (
    name === "AbortError" ||
    name === "TimeoutError" ||
    name === "TypeError" ||
    String(err.message ?? "").toLowerCase().includes("fetch")
  );
}

async function fetchWithBackoff(
  url,
  buildInit,
  { label = "request", retries = 3, baseDelayMs = 5000, timeoutMs = 20_000 } = {}
) {
  let lastTransientErr = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const init = typeof buildInit === "function" ? buildInit() : buildInit;
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.ok) return res;

      const bodySnippet = (await res.text().catch(() => "")).slice(0, 300);
      if (!RETRYABLE_HTTP_STATUSES.has(res.status)) {
        const err = new Error(`${label} failed (${res.status}): ${bodySnippet}`);
        err.httpStatus = res.status;
        throw err;
      }

      lastTransientErr = new TransientUpstreamError(
        `${label} temporary error (${res.status}): ${bodySnippet}`
      );

      if (attempt < retries) {
        const retryAfter = parseRetryAfterMs(res);
        const jitter = Math.floor(Math.random() * 2000);
        const waitMs =
          retryAfter ??
          Math.min(60_000, baseDelayMs * 2 ** attempt) + jitter;
        console.warn(
          `${label} returned ${res.status} (attempt ${attempt + 1}/${retries + 1}); waiting ${Math.round(waitMs / 1000)}s...`
        );
        await sleep(waitMs);
      }
    } catch (err) {
      if (err instanceof TransientUpstreamError || isRetryableNetworkError(err)) {
        lastTransientErr =
          err instanceof TransientUpstreamError
            ? err
            : new TransientUpstreamError(
                `${label} network/timeout error: ${err.message}`
              );
        if (attempt < retries) {
          const jitter = Math.floor(Math.random() * 1500);
          const waitMs = Math.min(60_000, baseDelayMs * 2 ** attempt) + jitter;
          console.warn(
            `${label} timed out/errored (attempt ${attempt + 1}/${retries + 1}); retrying in ${Math.round(waitMs / 1000)}s...`
          );
          await sleep(waitMs);
          continue;
        }
      } else {
        throw err;
      }
    }
  }

  throw lastTransientErr;
}

function stripHtml(raw) {
  return String(raw ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function hasBannedKeyword(text) {
  const lower = text.toLowerCase();
  return BANNED_KEYWORDS.some((kw) => lower.includes(kw));
}

function extractXmlTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? stripHtml(match[1]) : "";
}

function parseRssItems(xml, sourceName, maxItems = 6) {
  const items = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const block of itemMatches) {
    const title = extractXmlTag(block, "title");
    const link = extractXmlTag(block, "link");
    const description = extractXmlTag(block, "description");
    const imgMatch =
      block.match(/<media:content[^>]+url=["']([^"']+)["']/i) ??
      block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ??
      block.match(/<enclosure[^>]+url=["']([^"']+)["']/i) ??
      block.match(/<img[^>]+src=["']([^"']+)["']/i);
    const imageUrl = imgMatch?.[1]?.startsWith("http") ? imgMatch[1] : null;

    if (!title || !link || hasBannedKeyword(`${title} ${description}`)) {
      continue;
    }
    items.push({
      source: sourceName,
      title: title.slice(0, 180),
      summary: description.slice(0, 400),
      sourceUrl: link,
      imageUrl,
    });
    if (items.length >= maxItems) break;
  }
  return items;
}

async function fetchWikipediaCandidates() {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const url = `https://en.wikipedia.org/api/rest_v1/feed/featured/${yyyy}/${mm}/${dd}`;

  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const candidates = [];

  if (data.tfa?.title && data.tfa?.extract) {
    const title = data.tfa.titles?.normalized || data.tfa.title;
    if (!hasBannedKeyword(`${title} ${data.tfa.extract}`)) {
      candidates.push({
        source: "Wikipedia Featured Article",
        title: title.slice(0, 180),
        summary: data.tfa.extract.slice(0, 450),
        sourceUrl: data.tfa.content_urls?.desktop?.page ?? null,
        imageUrl: data.tfa.thumbnail?.source ?? null,
      });
    }
  }

  const mostRead = Array.isArray(data.mostread?.articles)
    ? data.mostread.articles
    : [];
  for (const art of mostRead) {
    if (candidates.length >= 4) break;
    const title = art.titles?.normalized || art.title || "";
    const extract = art.extract || "";
    if (!title || !extract || title === "Main Page") continue;
    if (hasBannedKeyword(`${title} ${extract}`)) continue;
    candidates.push({
      source: "Wikipedia Trending",
      title: title.slice(0, 180),
      summary: extract.slice(0, 400),
      sourceUrl: art.content_urls?.desktop?.page ?? null,
      imageUrl: art.thumbnail?.source ?? null,
    });
  }

  const onThisDay = Array.isArray(data.onthisday) ? data.onthisday : [];
  for (const ev of onThisDay.slice(0, 8)) {
    if (candidates.length >= 6) break;
    const page = ev.pages?.[0];
    if (!ev.text || hasBannedKeyword(ev.text)) continue;
    candidates.push({
      source: `Wikipedia On This Day (${ev.year ?? ""})`,
      title: (page?.titles?.normalized || ev.text).slice(0, 180),
      summary: `${ev.text} ${page?.extract ?? ""}`.trim().slice(0, 450),
      sourceUrl: page?.content_urls?.desktop?.page ?? null,
      imageUrl: page?.thumbnail?.source ?? null,
    });
  }

  return candidates;
}

async function fetchRssCandidates(url, sourceName, maxItems) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssItems(xml, sourceName, maxItems);
  } catch {
    return [];
  }
}

async function fetchHackerNewsCandidates() {
  try {
    const res = await fetch(
      "https://hacker-news.firebaseio.com/v0/topstories.json",
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return [];
    const ids = (await res.json()).slice(0, 16);
    const items = await Promise.all(
      ids.map(async (id) => {
        try {
          const r = await fetch(
            `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
            { signal: AbortSignal.timeout(5000) }
          );
          return r.ok ? r.json() : null;
        } catch {
          return null;
        }
      })
    );
    const out = [];
    for (const item of items) {
      if (!item || !item.title || !item.url) continue;
      if ((item.score ?? 0) < 120) continue;
      if (
        item.title.startsWith("Show HN:") ||
        item.title.startsWith("Ask HN:") ||
        hasBannedKeyword(item.title)
      ) {
        continue;
      }
      out.push({
        source: "Hacker News",
        title: item.title.slice(0, 180),
        summary: `Score ${item.score} tech/science story.`,
        sourceUrl: item.url,
        imageUrl: null,
      });
      if (out.length >= 4) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function curateWithGemini(candidates, apiKey) {
  const prompt = [
    "You are curating 2 daily discovery cards for 'Rabbit Hole', a private anti-doomscroll curiosity feed for two curious Indian readers.",
    "Pick ONLY the 2 genuinely coolest, most memorable, coffee-table-worthy stories from the candidates below (OR 1 candidate + 1 timeless Indian science/history, food-origin, word-etymology, math-paradox, or surreal-place card if one candidate set is weak).",
    "",
    "STRICT TASTE RULES:",
    "- BANNED: self-help or wellness sermons ('put your phone down', 'slow reading', productivity tips), elementary school animal trivia (e.g. whale heartbeats), bleak war/politics drama, clickbait, old 1800s/1900s patriotic history trivia, or random Western sports trivia.",
    "- LOVED: modern approachable AI & tech breakthroughs, weird healthcare/medical discoveries, Riemann-level math/science mysteries, surreal Dream Places (India or global), food origin stories, and surprising word etymologies.",
    "- If picking a candidate that already has an imageUrl, pass that exact imageUrl through unchanged (especially for dream_places). Never invent an imageUrl.",
    "- Write in warm, plain conversational English. NEVER use emdashes or endashes (use commas or periods instead).",
    "",
    "Allowed topic slugs (exact match): ai_tech, healthcare, math_ideas, dream_places, origins, true_stories, mind_world.",
    "",
    "Return valid JSON ONLY as an object { items: [...] } with 2 items. Each item must have:",
    "title (max 150 chars), body (3-4 sentences, max 850 chars), topic, sourceUrl (string or null), imageUrl (exact from candidate or null).",
    "",
    "CANDIDATES JSON:",
    JSON.stringify(candidates, null, 2),
  ].join("\n");

  let payload = null;
  let lastModelErr = null;

  for (let idx = 0; idx < GEMINI_MODELS.length; idx++) {
    const model = GEMINI_MODELS[idx];
    const isPrimary = idx === 0;
    try {
      const res = await fetchWithBackoff(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        () => ({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.6,
            },
          }),
        }),
        {
          label: `Gemini (${model})`,
          retries: isPrimary ? 3 : 1,
          baseDelayMs: 6000,
          timeoutMs: 30_000,
        }
      );
      payload = await res.json();
      break;
    } catch (err) {
      lastModelErr = err;
      // Skip unavailable fallback model IDs (404) or transient 503/429s to try the next model.
      if (err instanceof TransientUpstreamError || err?.httpStatus === 404) {
        console.warn(`Model ${model} unavailable (${err.message}); trying fallback if any...`);
        continue;
      }
      throw err;
    }
  }

  if (!payload) {
    throw lastModelErr ?? new TransientUpstreamError("All Gemini models unavailable.");
  }

  const raw = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error("Empty response from Gemini");
  const parsed = JSON.parse(raw);
  const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 2) : [];
  const allowedImages = new Set(
    candidates.map((c) => c.imageUrl).filter(Boolean)
  );
  return items.map((item) => ({
    ...item,
    title: String(item.title ?? "").replace(/\s*—\s*/g, ", ").replace(/\s*–\s*/g, " - "),
    body: String(item.body ?? "").replace(/\s*—\s*/g, ", ").replace(/\s*–\s*/g, " - "),
    imageUrl: allowedImages.has(item.imageUrl) ? item.imageUrl : null,
    sourceType: "auto",
  }));
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const cronSecret = process.env.CRON_SECRET?.trim();
  const baseUrl = process.env.APP_BASE_URL?.trim()?.replace(/\/+$/, "");

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }
  if (!cronSecret) {
    throw new Error("Missing CRON_SECRET environment variable.");
  }
  if (!baseUrl) {
    throw new Error(
      "Missing APP_BASE_URL secret/variable (set to your single-mode Vercel URL, e.g. https://your-app.vercel.app)."
    );
  }

  const [wiki, atlas, quanta, hn] = await Promise.all([
    fetchWikipediaCandidates().catch(() => []),
    fetchRssCandidates("https://www.atlasobscura.com/feeds/latest", "Atlas Obscura", 5),
    fetchRssCandidates("https://www.quantamagazine.org/feed/", "Quanta Magazine", 4),
    fetchHackerNewsCandidates(),
  ]);

  const candidates = [...atlas, ...wiki, ...quanta, ...hn].slice(0, 16);
  console.log(`Collected ${candidates.length} raw non-Reddit candidates.`);
  if (candidates.length === 0) {
    throw new Error("No candidates could be fetched from public feeds.");
  }

  const curated = await curateWithGemini(candidates, apiKey);
  if (curated.length === 0) {
    throw new Error("Gemini returned zero curated items.");
  }

  const ingestUrl = `${baseUrl}/api/curiosities/ingest`;
  const ingestRes = await fetchWithBackoff(
    ingestUrl,
    () => ({
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cronSecret}`,
      },
      body: JSON.stringify({ items: curated }),
    }),
    {
      label: "Ingest API",
      retries: 2,
      baseDelayMs: 3000,
      timeoutMs: 20_000,
    }
  );

  const bodyText = await ingestRes.text();
  console.log("Daily Rabbit Hole ingest succeeded:", bodyText);
}

main().catch((err) => {
  if (
    err instanceof TransientUpstreamError &&
    process.env.GITHUB_EVENT_NAME === "schedule"
  ) {
    console.warn(
      `::warning::Skipping today's Rabbit Hole drop after temporary upstream retries failed: ${err.message}`
    );
    process.exit(0);
  }
  console.error(err);
  process.exit(1);
});
