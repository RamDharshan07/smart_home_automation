import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import type { Device } from "@/lib/types";

async function ensureSeedData() {
  const db = await getDb();
  const devices = db.collection<Device>("devices");
  const now = new Date().toISOString();
  const targetDevices: Omit<Device, "_id">[] = [
    // Bedroom
    {
      type: "ac",
      room: "bedroom",
      status: "OFF",
      temperature: 24,
      updatedAt: now,
    },
    {
      type: "fan",
      room: "bedroom",
      status: "OFF",
      speed: 1,
      updatedAt: now,
    },
    {
      type: "light",
      room: "bedroom",
      status: "OFF",
      brightness: 0,
      updatedAt: now,
    },
    // Living room
    {
      type: "ac",
      room: "living_room",
      status: "OFF",
      temperature: 24,
      updatedAt: now,
    },
    {
      type: "fan",
      room: "living_room",
      status: "OFF",
      speed: 1,
      updatedAt: now,
    },
    {
      type: "light",
      room: "living_room",
      status: "OFF",
      brightness: 0,
      updatedAt: now,
    },
    // Kitchen
    {
      type: "ac",
      room: "kitchen",
      status: "OFF",
      temperature: 24,
      updatedAt: now,
    },
    {
      type: "fan",
      room: "kitchen",
      status: "OFF",
      speed: 1,
      updatedAt: now,
    },
    {
      type: "light",
      room: "kitchen",
      status: "OFF",
      brightness: 0,
      updatedAt: now,
    },
  ];

  // Ensure each (type, room) combo exists once
  await Promise.all(
    targetDevices.map((device) =>
      devices.updateOne(
        { type: device.type, room: device.room } as any,
        { $setOnInsert: device },
        { upsert: true },
      ),
    ),
  );
}

export async function GET() {
  try {
    await ensureSeedData();
    const db = await getDb();
    const devices = db.collection<Device>("devices");
    // One document per (type, room), most recently updated
    const all = await devices
      .aggregate<Device>([
        { $sort: { updatedAt: -1 } },
        {
          $group: {
            _id: { type: "$type", room: "$room" },
            doc: { $first: "$$ROOT" },
          },
        },
        { $replaceRoot: { newRoot: "$doc" } },
        { $sort: { room: 1, type: 1 } },
      ])
      .toArray();
    return NextResponse.json(all);
  } catch (err) {
    console.error("Error in GET /api/devices", err);
    return NextResponse.json(
      { error: "Failed to fetch devices" },
      { status: 500 },
    );
  }
}

