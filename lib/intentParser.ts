import type { DeviceType, Room } from "./types";

export type IntentType =
  | "turn_on"
  | "turn_off"
  | "set_temperature"
  | "set_speed"
  | "set_brightness"
  | "increase_brightness"
  | "decrease_brightness"
  | "query_temperature"
  | "unknown";

export interface ParsedIntent {
  intent: IntentType;
  device?: DeviceType;
  room?: Room;
  value?: number;
}

const DEVICE_KEYWORDS: Record<DeviceType, string[]> = {
  ac: ["ac", "air conditioner", "aircon"],
  fan: ["fan"],
  light: ["light", "lamp"],
};

const ROOM_KEYWORDS: Record<Room, string[]> = {
  bedroom: ["bedroom"],
  living_room: ["living room", "hall", "living"],
  kitchen: ["kitchen"],
};

function detectDevice(text: string): DeviceType | undefined {
  for (const [device, keywords] of Object.entries(DEVICE_KEYWORDS) as [
    DeviceType,
    string[],
  ][]) {
    if (keywords.some((k) => text.includes(k))) {
      return device;
    }
  }
  return undefined;
}

function detectRoom(text: string): Room | undefined {
  for (const [room, keywords] of Object.entries(ROOM_KEYWORDS) as [
    Room,
    string[],
  ][]) {
    if (keywords.some((k) => text.includes(k))) {
      return room;
    }
  }
  return undefined;
}

function extractNumber(text: string): number | undefined {
  const match = text.match(/(-?\d+(\.\d+)?)/);
  if (!match) return undefined;
  return Number(match[1]);
}

export function parseIntent(rawText: string): ParsedIntent {
  const text = rawText.toLowerCase();

  let device = detectDevice(text);
  const room = detectRoom(text);
  const value = extractNumber(text);

  // If user talks about brightness but never says "light",
  // assume they mean the light.
  if (!device && text.includes("brightness")) {
    device = "light";
  }

  let intent: IntentType = "unknown";

  if (text.includes("turn on") || text.includes("switch on")) {
    intent = "turn_on";
  } else if (text.includes("turn off") || text.includes("switch off")) {
    intent = "turn_off";
  } else if (
    // More tolerant AC temperature command:
    // "set ac 22", "set ac to 22", "set ac 22°", "set temperature to 22"
    text.includes("set") &&
    (text.includes("degree") ||
      text.includes("temperature") ||
      (device === "ac" && value !== undefined))
  ) {
    intent = "set_temperature";
    if (!device) {
      device = "ac";
    }
  } else if (text.includes("set") && text.includes("speed")) {
    intent = "set_speed";
    if (!device) {
      device = "fan";
    }
  } else if (
    text.includes("set") &&
    (text.includes("brightness") || device === "light")
  ) {
    intent = "set_brightness";
    if (!device) {
      device = "light";
    }
  } else if (text.includes("increase") && text.includes("brightness")) {
    intent = "increase_brightness";
    if (!device) {
      device = "light";
    }
  } else if (text.includes("decrease") && text.includes("brightness")) {
    intent = "decrease_brightness";
    if (!device) {
      device = "light";
    }
  } else if (
    (text.includes("what is") || text.includes("tell") || text.includes("show")) &&
    text.includes("temperature")
  ) {
    intent = "query_temperature";
    if (!device) {
      device = "ac";
    }
  }

  return {
    intent,
    device,
    room,
    value,
  };
}

