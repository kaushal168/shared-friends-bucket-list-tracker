import { getDb } from "../src/db";
import { ensureSeeded } from "../src/db/seed";

async function main() {
  const forceReset = process.argv.includes("--refresh");
  const db = await getDb();
  const seeded = await ensureSeeded(db, { forceReset });
  console.log(
    seeded
      ? forceReset
        ? "Database refreshed with updated starter timeline & bucket-list items."
        : "Starter timeline & bucket-list items seeded."
      : "Database was already seeded; pass --refresh to replace with the starter pack."
  );
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
