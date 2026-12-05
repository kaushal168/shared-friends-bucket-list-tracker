import { CoverScreen } from "@/components/CoverScreen";
import { Workspace } from "@/components/Workspace";
import { getDb } from "@/db";
import { listGoalsWithSteps } from "@/db/queries";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSessionUser } from "@/lib/session";
import { getUserNames } from "@/lib/user-names";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentSessionUser();

  if (!user) {
    return <CoverScreen />;
  }

  const db = await getDb();
  await ensureSeeded(db);
  const initialGoals = await listGoalsWithSteps(db, false);
  const userNames = getUserNames();

  return (
    <Workspace
      user={user}
      userNames={userNames}
      initialGoals={initialGoals}
    />
  );
}
