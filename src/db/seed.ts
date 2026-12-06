import { eq } from "drizzle-orm";
import type { AppDatabase } from "./index";
import { appMeta, goals, goalSteps } from "./schema";
import {
  computeHorizonFromDate,
  type AppUser,
  type CompletionMode,
  type GoalCategory,
  type GoalKind,
  type GoalOwner,
  type GoalStatus,
} from "@/lib/types";

interface SeedGoal {
  kind: GoalKind;
  title: string;
  notes: string;
  category: GoalCategory;
  targetOffsetDays?: number;
  fixedTargetDate?: string;
  owner: GoalOwner;
  completionMode?: CompletionMode;
  recurMonths?: number;
  createdBy: AppUser;
  status: GoalStatus;
  steps?: string[];
}

const STARTER_GOALS: SeedGoal[] = [
  // Shared Timeline Goals
  {
    kind: "timeline",
    title: "Monthly Virtual Game Night",
    notes:
      "At least one proper session a month: online board games, two-player card games, or trivia, with zero work talk allowed.",
    category: "creative",
    targetOffsetDays: 25,
    owner: "both",
    recurMonths: 1,
    createdBy: "user1",
    status: "in_progress",
    steps: [
      "Pick this month's game",
      "Lock in a Friday or Saturday night",
      "Keep a running shared scoreboard",
    ],
  },
  {
    kind: "timeline",
    title: "5-Movie Watch Party & Review Streak",
    notes:
      "Pick 5 movies across different genres, watch them synced up over call, and log a joint rating plus a 2-line verdict for each.",
    category: "creative",
    targetOffsetDays: 80,
    owner: "both",
    recurMonths: 3,
    createdBy: "user2",
    status: "dreaming",
    steps: [
      "Watch Movies 1 & 2 and log verdicts",
      "Watch Movies 3 & 4 together",
      "Movie 5 finale and tier list ranking",
    ],
  },
  {
    kind: "timeline",
    title: "Reunion Weekend & Cafe Hop",
    notes:
      "One dedicated in-person weekend of board game cafes, rating 3 new cafes, and a late-night dessert run.",
    category: "travel",
    targetOffsetDays: 90,
    owner: "both",
    createdBy: "user1",
    status: "dreaming",
    steps: [
      "Lock in the weekend and book travel",
      "Shortlist 3 cafes and 1 board game spot",
      "Execute the late-night dessert run",
    ],
  },

  // User 1 Timeline Goals
  {
    kind: "timeline",
    title: "12-Week Strength Consistency Streak",
    notes:
      "Hit consistent gym sessions, progressively overload the lifts, and stay locked in on daily nutrition.",
    category: "health",
    targetOffsetDays: 84,
    owner: "user1",
    createdBy: "user1",
    status: "in_progress",
    steps: [
      "Complete Weeks 1 to 4 consistently",
      "Complete Weeks 5 to 8 with progressive overload",
      "Finish Week 12 and log PRs",
    ],
  },
  {
    kind: "timeline",
    title: "Official 10K Road Run",
    notes:
      "Build endurance steadily, register for a timed 10K race, and cross the finish line strong.",
    category: "health",
    targetOffsetDays: 135,
    owner: "user1",
    createdBy: "user1",
    status: "dreaming",
    steps: [
      "Hit a comfortable 5K pace",
      "Complete an 8K training run",
      "Register and finish the timed 10K",
    ],
  },
  {
    kind: "timeline",
    title: "First Mountain Weekend Trek",
    notes:
      "Tick off a scenic beginner mountain trek with sunrise views.",
    category: "travel",
    targetOffsetDays: 160,
    owner: "user1",
    createdBy: "user1",
    status: "dreaming",
    steps: [
      "Pick trek window and route",
      "Sort layering gear and boots",
      "Summit and catch the ridge views",
    ],
  },

  // User 2 Timeline Goals
  {
    kind: "timeline",
    title: "Weekly Home Strength & Movement",
    notes:
      "Stay active multiple times a week with Pilates, dumbbells, pullup bar sets, and regular walks.",
    category: "health",
    targetOffsetDays: 30,
    owner: "user2",
    recurMonths: 1,
    createdBy: "user2",
    status: "in_progress",
    steps: [
      "Pilates sessions",
      "Dumbbell circuits",
      "Pullup bar sets & hangs",
      "Regular outdoor walks",
    ],
  },
  {
    kind: "timeline",
    title: "Build Portfolio & Art Gallery Website",
    notes:
      "Design and launch a personal website featuring a clean portfolio and a dedicated gallery for drawings.",
    category: "creative",
    targetOffsetDays: 75,
    owner: "user2",
    createdBy: "user2",
    status: "dreaming",
    steps: [
      "Curate favourite drawings and photograph them cleanly",
      "Design and build the portfolio and gallery layout",
      "Deploy live and share the link",
    ],
  },
  {
    kind: "timeline",
    title: "Read Novels for Pure Joy",
    notes:
      "Carve out cozy evening time to read 3 novels from cover to cover with zero guilt.",
    category: "creative",
    targetOffsetDays: 85,
    owner: "user2",
    createdBy: "user2",
    status: "in_progress",
    steps: ["Finish Novel #1", "Finish Novel #2", "Finish Novel #3"],
  },

  // Life Bucket List: Shared
  {
    kind: "bucket",
    title: "Mountain Sunrise Trip",
    notes:
      "A proper hill-station or beginner trek getaway together with a mandatory golden sunrise view.",
    category: "travel",
    owner: "both",
    createdBy: "user1",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "Live Concert Front Rows",
    notes:
      "Score front-row seats or pit spots to a massive live concert together and lose our voices.",
    category: "creative",
    owner: "both",
    createdBy: "user2",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "Stand-Up Comedy Front Rows",
    notes:
      "Sit right in the front row of a live stand-up show together.",
    category: "creative",
    owner: "both",
    createdBy: "user2",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "3-Year Time-Capsule Letters",
    notes:
      "Each write a letter for the other to unlock in 3 years and seal it inside the app's memory notes.",
    category: "creative",
    owner: "both",
    completionMode: "each",
    createdBy: "user2",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "Explore a Brand-New City Together",
    notes:
      "Pick somewhere neither of us has ever visited before and explore with zero rigid itinerary.",
    category: "travel",
    owner: "both",
    createdBy: "user1",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "City Dessert & Street-Food Crawl (Rate Top 5)",
    notes:
      "Hit 5 iconic spots in one evening and build our official shared tier list.",
    category: "travel",
    owner: "both",
    createdBy: "user1",
    status: "dreaming",
  },

  // Life Bucket List: User 1
  {
    kind: "bucket",
    title: "Learn to Ride a Two-Wheeler",
    notes:
      "Finally learn to ride a scooter or motorbike comfortably and confidently.",
    category: "misc",
    owner: "user1",
    createdBy: "user1",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "Ship a Side Project to 1,000+ Users",
    notes:
      "Take one web app from build to real organic traction.",
    category: "productive",
    owner: "user1",
    createdBy: "user1",
    status: "dreaming",
  },

  // Life Bucket List: User 2
  {
    kind: "bucket",
    title: "Learn to Roller Skate",
    notes:
      "Lace up a pair of roller skates and glide smoothly without holding onto the railing.",
    category: "misc",
    owner: "user2",
    createdBy: "user2",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "Print a Mini-Zine of Essays",
    notes:
      "Compile favourite essays into a physical printed booklet or zine.",
    category: "creative",
    owner: "user2",
    createdBy: "user2",
    status: "dreaming",
  },
  {
    kind: "bucket",
    title: "Dream International Trip",
    notes:
      "Plan and tick off a bucket-list international trip.",
    category: "travel",
    owner: "user2",
    createdBy: "user2",
    status: "dreaming",
  },
];

function formatFutureDate(offsetDays: number, now: Date): string {
  const target = new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000);
  return target.toISOString().slice(0, 10);
}

export async function seedStarterGoalsForRoom(
  db: AppDatabase,
  roomId: number | null
): Promise<void> {
  const now = new Date();

  for (const item of STARTER_GOALS) {
    const targetDate = item.fixedTargetDate
      ? item.fixedTargetDate
      : item.targetOffsetDays
        ? formatFutureDate(item.targetOffsetDays, now)
        : null;

    const horizon =
      item.kind === "timeline" && targetDate
        ? computeHorizonFromDate(targetDate, now)
        : null;

    const [created] = await db
      .insert(goals)
      .values({
        roomId,
        kind: item.kind,
        title: item.title,
        notes: item.notes,
        category: item.category,
        horizon,
        targetDate,
        owner: item.owner,
        completionMode:
          item.owner === "both" ? (item.completionMode ?? "together") : "together",
        recurMonths: item.kind === "timeline" ? (item.recurMonths ?? null) : null,
        status: item.status,
        isArchived: false,
        createdBy: item.createdBy,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (created && item.steps && item.steps.length > 0) {
      await db.insert(goalSteps).values(
        item.steps.map((label, idx) => ({
          goalId: created.id,
          label,
          isDone: false,
          sortOrder: idx,
        }))
      );
    }
  }
}

export async function ensureSeeded(
  db: AppDatabase,
  options?: { forceReset?: boolean }
): Promise<boolean> {
  if (options?.forceReset) {
    await db.delete(goals);
    await db.delete(appMeta).where(eq(appMeta.key, "seeded"));
  }

  const existing = await db
    .select()
    .from(appMeta)
    .where(eq(appMeta.key, "seeded"))
    .limit(1);

  if (existing[0]?.value === "true") {
    return false;
  }

  const insertedFlag = await db
    .insert(appMeta)
    .values({ key: "seeded", value: "true" })
    .onConflictDoNothing()
    .returning();

  if (insertedFlag.length === 0) {
    return false;
  }

  await seedStarterGoalsForRoom(db, null);
  return true;
}
