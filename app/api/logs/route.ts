import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import type { LogEntry } from "@/lib/types";

export async function GET() {
  try {
    const db = await getDb();
    const logs = db.collection<LogEntry>("logs");
    const all = await logs
      .find()
      .sort({ timestamp: -1 })
      .limit(50)
      .toArray();
    return NextResponse.json(all);
  } catch (err) {
    console.error("Error in GET /api/logs", err);
    return NextResponse.json(
      { error: "Failed to fetch logs" },
      { status: 500 },
    );
  }
}

