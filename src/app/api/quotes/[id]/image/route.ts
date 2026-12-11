import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { quotes } from "@/db/schema";
import { getAppMode } from "@/lib/app-mode";
import { getCurrentSession } from "@/lib/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (getAppMode() !== "single") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const quoteId = Number(id);
  if (!Number.isInteger(quoteId) || quoteId <= 0) {
    return NextResponse.json({ error: "Invalid quote id" }, { status: 400 });
  }

  const db = await getDb();
  const rows = await db
    .select({
      mimeType: quotes.imageMimeType,
      data: quotes.imageData,
    })
    .from(quotes)
    .where(eq(quotes.id, quoteId))
    .limit(1);

  const row = rows[0];
  if (!row || !row.mimeType || !row.data) {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }

  const buf = Buffer.from(row.data, "base64");
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": row.mimeType,
      "Content-Length": String(buf.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
