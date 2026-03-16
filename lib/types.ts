export type DeviceType = "ac" | "fan" | "light";

export type Room = "bedroom" | "living_room" | "kitchen";

export interface Device {
  _id?: string;
  type: DeviceType;
  room: Room;
  status: "ON" | "OFF";
  temperature?: number; // 16–30 for AC
  speed?: number; // 1–5 for Fan
  brightness?: number; // 0–100 for Light
  updatedAt: string;
}

export interface LogEntry {
  _id?: string;
  commandText: string;
  detectedIntent: string;
  device: string;
  room?: string;
  value?: number;
  timestamp: string;
}

