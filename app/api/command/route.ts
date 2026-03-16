import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { parseIntent } from "@/lib/intentParser";
import { publishLightState } from "@/lib/mqtt";
import type { Device, LogEntry } from "@/lib/types";
import type { Filter } from "mongodb";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const text: string = body.text;
    if (!text || typeof text !== "string") {
      return NextResponse.json(
        { error: "Missing 'text' in request body" },
        { status: 400 },
      );
    }

    const parsed = parseIntent(text);
    const db = await getDb();
    const devices = db.collection<Device>("devices");
    const logs = db.collection<LogEntry>("logs");

    const now = new Date().toISOString();

    let message = "Command processed";

    if (!parsed.device) {
      message = "Could not detect device from command";
    } else if (parsed.intent === "unknown") {
      message = "Could not understand intent from command";
    } else {
      const query: Partial<Device> = {
        type: parsed.device,
      };
      if (parsed.room) {
        query.room = parsed.room;
      }

      const existing = await devices.findOne(query as Filter<Device>);
      if (!existing) {
        message = "No matching device found for this command";
      } else {
        const update: Partial<Device> = { updatedAt: now };

        switch (parsed.intent) {
          case "turn_on":
            update.status = "ON";
            break;
          case "turn_off":
            update.status = "OFF";
            break;
          case "set_temperature":
            if (parsed.device === "ac" && parsed.value !== undefined) {
              const temp = Math.min(30, Math.max(16, Math.round(parsed.value)));
              update.temperature = temp;
              update.status = "ON";
            }
            break;
          case "set_speed":
            if (parsed.device === "fan" && parsed.value !== undefined) {
              const speed = Math.min(5, Math.max(1, Math.round(parsed.value)));
              update.speed = speed;
              update.status = "ON";
            }
            break;
          case "set_brightness":
            if (parsed.device === "light" && parsed.value !== undefined) {
              const b = Math.min(100, Math.max(0, Math.round(parsed.value)));
              update.brightness = b;
              update.status = b > 0 ? "ON" : "OFF";
            }
            break;
          case "increase_brightness":
            if (parsed.device === "light") {
              const current = existing.brightness ?? 0;
              const increased = Math.min(100, current + 10);
              update.brightness = increased;
              update.status = increased > 0 ? "ON" : "OFF";
            }
            break;
          case "decrease_brightness":
            if (parsed.device === "light") {
              const current = existing.brightness ?? 0;
              const decreased = Math.max(0, current - 10);
              update.brightness = decreased;
              update.status = decreased > 0 ? "ON" : "OFF";
            }
            break;
          case "query_temperature":
            if (parsed.device === "ac") {
              const temp = existing.temperature ?? 24;
              message = `AC temperature is ${temp}°C`;
            }
            break;
          default:
            break;
        }

        if (parsed.intent !== "query_temperature") {
          const existingId = (existing as unknown as { _id: unknown })._id;
          await devices.updateOne(
            { _id: existingId } as Filter<Device>,
            { $set: update },
          );
          // Publish light state to MQTT for Wokwi simulation (no change to dashboard/sim)
          if (existing.type === "light") {
            const finalStatus = (update.status ?? existing.status) as "ON" | "OFF";
            publishLightState(existing.room, finalStatus);
          }
        }
      }
    }

    await logs.insertOne({
      commandText: text,
      detectedIntent: parsed.intent,
      device: parsed.device ?? "unknown",
      room: parsed.room,
      value: parsed.value,
      timestamp: now,
    });

    return NextResponse.json({
      message,
      parsed,
    });
  } catch (err) {
    console.error("Error in POST /api/command", err);
    return NextResponse.json(
      { error: "Failed to process command" },
      { status: 500 },
    );
  }
}

