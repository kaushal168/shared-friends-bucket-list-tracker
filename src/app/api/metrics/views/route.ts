import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getMultiPageViews, incrementMultiPageViews } from "@/db/queries";
import { getAppMode } from "@/lib/app-mode";

export async function GET() {
  if (getAppMode() !== "multi") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const db = await getDb();
  const views = await getMultiPageViews(db);
  return NextResponse.json({ views });
}

export async function POST() {
  if (getAppMode() !== "multi") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const db = await getDb();
  const views = await incrementMultiPageViews(db);
  return NextResponse.json({ views });
}
