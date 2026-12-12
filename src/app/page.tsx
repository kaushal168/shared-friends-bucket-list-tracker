import { eq } from "drizzle-orm";
import { CoverScreen } from "@/components/CoverScreen";
import { Workspace } from "@/components/Workspace";
import { getDb } from "@/db";
import {
  getMultiPageViews,
  getSyncState,
  listCuriosities,
  listGoalsWithSteps,
} from "@/db/queries";
import { ensureCuriositiesSeeded } from "@/db/curiosities-seed";
import { rooms } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAppMode } from "@/lib/app-mode";
import { getCurrentSession } from "@/lib/session";
import { getUserNames } from "@/lib/user-names";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams?: Promise<{ room?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const appMode = getAppMode();
  const params = searchParams ? await searchParams : {};
  const initialRoomCode =
    typeof params?.room === "string" ? params.room : undefined;

  const session = await getCurrentSession();

  const loadMultiViews = async (): Promise<number | undefined> => {
    if (appMode !== "multi") return undefined;
    try {
      const db = await getDb();
      return await getMultiPageViews(db);
    } catch {
      return undefined;
    }
  };

  if (!session) {
    const initialViews = await loadMultiViews();
    return (
      <CoverScreen
        appMode={appMode}
        initialRoomCode={initialRoomCode}
        initialViews={initialViews}
      />
    );
  }

  const db = await getDb();

  if (appMode === "multi") {
    if (!session.roomId) {
      const initialViews = await loadMultiViews();
      return (
        <CoverScreen
          appMode={appMode}
          initialRoomCode={initialRoomCode}
          initialViews={initialViews}
        />
      );
    }

    const [room] = await db
      .select({
        id: rooms.id,
        slug: rooms.slug,
        user1Name: rooms.user1Name,
        user2Name: rooms.user2Name,
      })
      .from(rooms)
      .where(eq(rooms.id, session.roomId))
      .limit(1);

    if (!room) {
      const initialViews = await loadMultiViews();
      return (
        <CoverScreen
          appMode={appMode}
          initialRoomCode={initialRoomCode}
          initialViews={initialViews}
        />
      );
    }

    const [initialGoals, syncState] = await Promise.all([
      listGoalsWithSteps(db, false, room.id),
      getSyncState(db, room.id),
    ]);

    return (
      <Workspace
        appMode={appMode}
        roomSlug={room.slug}
        user={session.user}
        userNames={{ user1: room.user1Name, user2: room.user2Name }}
        initialGoals={initialGoals}
        initialSyncVersion={syncState.version}
      />
    );
  }

  await ensureSeeded(db);
  await ensureCuriositiesSeeded(db);
  const [initialGoals, initialCuriosities, syncState] = await Promise.all([
    listGoalsWithSteps(db, false, null),
    listCuriosities(db, session.user),
    getSyncState(db, null),
  ]);
  const userNames = getUserNames();
  const aiExpandAvailable = Boolean(process.env.GEMINI_API_KEY?.trim());

  return (
    <Workspace
      appMode={appMode}
      user={session.user}
      userNames={userNames}
      initialGoals={initialGoals}
      initialCuriosities={initialCuriosities}
      aiExpandAvailable={aiExpandAvailable}
      initialSyncVersion={syncState.version}
    />
  );
}
