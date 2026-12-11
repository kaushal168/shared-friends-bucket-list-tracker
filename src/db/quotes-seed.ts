import { eq, sql } from "drizzle-orm";
import type { AppDatabase } from "./index";
import { appMeta, quotes } from "./schema";
import type { QuoteCategory } from "@/lib/types";

interface SeedQuote {
  text: string;
  category: QuoteCategory;
}

export const STARTER_QUOTES: readonly SeedQuote[] = [
  // Gentle ambition & corporate life
  {
    category: "ambition",
    text: "You don’t have to burn out to prove you’re serious about where you’re going.",
  },
  {
    category: "ambition",
    text: "Quiet competence always outlasts loud urgency.",
  },
  {
    category: "ambition",
    text: "Ambition feels much lighter when you stop performing it and start building it.",
  },
  {
    category: "ambition",
    text: "You are allowed to want the big room, the title, and the quiet evening after.",
  },
  {
    category: "ambition",
    text: "Wealth isn’t a flex; it’s the freedom to never rush a decision out of panic.",
  },
  {
    category: "ambition",
    text: "Walk into the room knowing your perspective is the reason you’re at the table.",
  },
  {
    category: "ambition",
    text: "Softness isn’t the opposite of leadership—it’s what makes people actually listen.",
  },
  {
    category: "ambition",
    text: "Let your work be sharp, and let your nervous system stay soft.",
  },
  {
    category: "ambition",
    text: "You don’t need to shrink to fit the room, or harden to survive it.",
  },
  {
    category: "ambition",
    text: "Success only counts if you still like the person who gets to live inside it.",
  },

  // Writing, voice & creating over consuming
  {
    category: "writing",
    text: "Close the feed; your own thoughts are more interesting than the algorithm’s.",
  },
  {
    category: "writing",
    text: "Overthinking is just a rough draft waiting to be edited into something honest.",
  },
  {
    category: "writing",
    text: "Write the sentence you’re slightly afraid to say out loud—that’s the one people save.",
  },
  {
    category: "writing",
    text: "Someone’s heavy Monday is going to feel lighter because you didn’t keep that thought to yourself.",
  },
  {
    category: "writing",
    text: "You don’t need a massive audience to have a voice that matters; you just need to tell the truth.",
  },
  {
    category: "writing",
    text: "Consuming makes you feel behind; creating brings you back to yourself.",
  },
  {
    category: "writing",
    text: "A messy page written today beats a masterpiece you’ve been rehearsing in your head for months.",
  },
  {
    category: "writing",
    text: "Your sensitivity isn’t a flaw in a corporate world—it’s your entire edge as a writer.",
  },
  {
    category: "writing",
    text: "Stop scrolling for inspiration when you’re already sitting on three chapters of your own life.",
  },
  {
    category: "writing",
    text: "Say it simply. The right people don’t need you to be louder, just real.",
  },

  // Reading, slowness & quiet luxury
  {
    category: "slowness",
    text: "Buying a book without checking the price is a small promise that you’ll always invest in your own mind.",
  },
  {
    category: "slowness",
    text: "One more chapter is a much better way to end the night than one more scroll.",
  },
  {
    category: "slowness",
    text: "A good life has room for unhurried coffee, a heavy book, and nowhere else to be.",
  },
  {
    category: "slowness",
    text: "Protecting your attention is the quietest form of self-respect.",
  },
  {
    category: "slowness",
    text: "Let your home feel like an exhale after a loud week.",
  },
  {
    category: "slowness",
    text: "Not everything needs to be documented to be meaningful; some moments are just for you.",
  },
  {
    category: "slowness",
    text: "Slow mornings aren’t lazy—they’re how you keep the day from owning you.",
  },
  {
    category: "slowness",
    text: "Keep a stack of unread books nearby; it’s a reminder that there is always more to discover.",
  },
  {
    category: "slowness",
    text: "Peace isn’t the absence of goals; it’s knowing you’re not at war with your own pace.",
  },
  {
    category: "slowness",
    text: "Make your offline life so warm that the screen stops feeling like an escape.",
  },

  // Consistency, body & showing up
  {
    category: "consistency",
    text: "You don’t need a surge of motivation; you just need to keep the promise you made to yourself yesterday.",
  },
  {
    category: "consistency",
    text: "Showing up at 60% on a hard day builds more self-trust than 100% on an easy one.",
  },
  {
    category: "consistency",
    text: "Take care of your body like it’s the only place your mind gets to live—because it is.",
  },
  {
    category: "consistency",
    text: "Discipline doesn’t have to sound like punishment; it can just be love with a schedule.",
  },
  {
    category: "consistency",
    text: "Small, boring repetitions are what actually change your life.",
  },
  {
    category: "consistency",
    text: "Move your body to clear the noise, not to earn your rest.",
  },
  {
    category: "consistency",
    text: "Perfection is just procrastination wearing a nicer outfit.",
  },
  {
    category: "consistency",
    text: "Every time you show up when you didn’t feel like it, you cast a vote for who you’re becoming.",
  },
  {
    category: "consistency",
    text: "Rest is part of the rhythm, not a break from it.",
  },
  {
    category: "consistency",
    text: "You don’t have to fix everything this week—just don’t abandon your habits.",
  },

  // Grounding, timing & self-trust
  {
    category: "grounding",
    text: "Nothing that is genuinely meant for you will require you to betray your peace to keep it.",
  },
  {
    category: "grounding",
    text: "Breathe out the timeline you borrowed from someone else’s life.",
  },
  {
    category: "grounding",
    text: "You are already living through things you once thought you couldn’t handle.",
  },
  {
    category: "grounding",
    text: "Let good things arrive without immediately bracing for them to leave.",
  },
  {
    category: "grounding",
    text: "Being deeply loved isn’t something you have to overwork to deserve.",
  },
  {
    category: "grounding",
    text: "Trust the quiet seasons; roots don’t make noise while they’re growing.",
  },
  {
    category: "grounding",
    text: "You don’t need all ten steps to be visible—just enough clarity for the next one.",
  },
  {
    category: "grounding",
    text: "Notice how often things have quietly worked out in your favour, even when you were worried.",
  },
  {
    category: "grounding",
    text: "You are allowed to outgrow old versions of yourself without hating who you used to be.",
  },
  {
    category: "grounding",
    text: "Calm, creative, courageous, enough—come back to that whenever the day gets loud.",
  },
];

const QUOTES_SEED_FLAG = "quotes_seeded_v1";

export async function ensureQuotesTable(db: AppDatabase): Promise<void> {
  await db.run(
    sql.raw(`
      CREATE TABLE IF NOT EXISTS quotes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'grounding',
        author TEXT NOT NULL DEFAULT '',
        image_mime_type TEXT,
        image_data TEXT,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL DEFAULT 'user1',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `)
  );
}

export async function ensureQuotesSeeded(db: AppDatabase): Promise<boolean> {
  await ensureQuotesTable(db);

  const existing = await db
    .select()
    .from(appMeta)
    .where(eq(appMeta.key, QUOTES_SEED_FLAG))
    .limit(1);

  if (existing[0]?.value === "true") {
    return false;
  }

  const insertedFlag = await db
    .insert(appMeta)
    .values({ key: QUOTES_SEED_FLAG, value: "true" })
    .onConflictDoNothing()
    .returning();

  if (insertedFlag.length === 0) {
    return false;
  }

  const baseMs = Date.now();
  await db.insert(quotes).values(
    STARTER_QUOTES.map((q, idx) => {
      const ts = new Date(baseMs - (STARTER_QUOTES.length - idx) * 1000);
      return {
        text: q.text,
        category: q.category,
        author: "",
        imageMimeType: null,
        imageData: null,
        isFavorite: false,
        createdBy: "user1" as const,
        createdAt: ts,
        updatedAt: ts,
      };
    })
  );

  return true;
}
