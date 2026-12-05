import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type AppDatabase = LibSQLDatabase<typeof schema>;

let cachedClient: Client | null = null;
let cachedDb: AppDatabase | null = null;
let cachedUrl: string | null = null;
let pragmaApplied = false;

export function createDatabase(url: string, authToken?: string): {
  client: Client;
  db: AppDatabase;
} {
  const client = createClient({
    url,
    authToken: authToken || undefined,
  });
  const db = drizzle(client, { schema });
  return { client, db };
}

function resolveDatabaseConfig(): { url: string; authToken?: string } {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (url) {
    return { url, authToken };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "TURSO_DATABASE_URL must be set in production environments."
    );
  }

  return { url: "file:./local.db" };
}

export async function getDb(): Promise<AppDatabase> {
  const { url, authToken } = resolveDatabaseConfig();

  if (!cachedDb || !cachedClient || cachedUrl !== url) {
    const created = createDatabase(url, authToken);
    cachedClient = created.client;
    cachedDb = created.db;
    cachedUrl = url;
    pragmaApplied = false;
  }

  if (!pragmaApplied) {
    try {
      await cachedClient.execute("PRAGMA foreign_keys = ON;");
    } catch {
      // Remote libSQL environments handle foreign keys cleanly; ignore if unsupported.
    }
    pragmaApplied = true;
  }

  return cachedDb;
}
