"use client";

import { useEffect, useState } from "react";
import type { Device, LogEntry } from "@/lib/types";

declare global {
  interface Window {
    webkitSpeechRecognition?: any;
    SpeechRecognition?: any;
  }
}

function classNames(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export default function Home() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [listening, setListening] = useState(false);
  const [lastCommand, setLastCommand] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [typedCommand, setTypedCommand] = useState<string>("");

  async function fetchDevicesAndLogs() {
    try {
      const [devicesRes, logsRes] = await Promise.all([
        fetch("/api/devices"),
        fetch("/api/logs"),
      ]);
      const devicesData = await devicesRes.json();
      const logsData = await logsRes.json();
      setDevices(devicesData);
      setLogs(logsData);
    } catch (err) {
      console.error("Failed to fetch devices/logs", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDevicesAndLogs();
    const interval = setInterval(fetchDevicesAndLogs, 2000);
    return () => clearInterval(interval);
  }, []);

  async function sendCommand(text: string) {
    if (!text.trim()) {
      setStatusMessage("Please enter a command.");
      return;
    }
    setLastCommand(text);
    setStatusMessage("Processing command...");
    try {
      const res = await fetch("/api/command", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage(data.error || "Command failed.");
      } else {
        setStatusMessage(data.message || "Command processed.");
        setTypedCommand("");
        fetchDevicesAndLogs();
      }
    } catch (err) {
      console.error("Error sending command", err);
      setStatusMessage("Error sending command.");
    }
  }

  function startListening() {
    const SpeechRecognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setStatusMessage(
        "Speech recognition not supported or network unavailable. Use the text box to type commands.",
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setListening(true);
      setStatusMessage("Listening... speak your command.");
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setLastCommand(transcript);
      await sendCommand(transcript);
    };

    recognition.onerror = () => {
      setStatusMessage("Error during speech recognition.");
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognition.start();
  }

  function groupByRoom(devicesList: Device[]) {
    const byRoom: Record<string, Device[]> = {};
    for (const d of devicesList) {
      if (!byRoom[d.room]) byRoom[d.room] = [];
      byRoom[d.room].push(d);
    }
    return byRoom;
  }

  const devicesByRoom = groupByRoom(devices);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-10">
        <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Smart Home Control Center
            </h1>
            <p className="mt-1 text-sm text-slate-300 sm:text-base">
              Voice-controlled simulation of AC, fan, and lights with real-time
              updates.
            </p>
          </div>
          <button
            type="button"
            onClick={startListening}
            className={classNames(
              "inline-flex items-center justify-center rounded-full px-5 py-2 text-sm font-medium shadow-lg transition",
              listening
                ? "bg-red-500 text-white shadow-red-500/50"
                : "bg-emerald-500 text-white shadow-emerald-500/50 hover:bg-emerald-400",
            )}
          >
            <span className="mr-2 inline-flex h-3 w-3 items-center justify-center">
              <span
                className={classNames(
                  "inline-block h-2 w-2 rounded-full",
                  listening ? "bg-red-200 animate-pulse" : "bg-emerald-200",
                )}
              />
            </span>
            {listening ? "Listening..." : "Tap to Speak Command"}
          </button>
        </header>

        <section className="grid gap-4 rounded-2xl bg-slate-900/50 p-4 shadow-xl shadow-black/40 ring-1 ring-white/10 sm:grid-cols-3 sm:gap-6 sm:p-6">
          <div className="col-span-2 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-50 sm:text-lg">
                Virtual Devices
              </h2>
              {loading && (
                <span className="text-xs text-slate-400">Loading devices…</span>
              )}
            </div>

            <div className="space-y-4">
              {devices.length === 0 && !loading && (
                <p className="text-sm text-slate-400">
                  No devices found. Make sure MongoDB is running.
                </p>
              )}

              {Object.entries(devicesByRoom).map(([room, roomDevices]) => (
                <div key={room} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {room.replace("_", " ")}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {roomDevices.map((device, index) => {
                      const isOn = device.status === "ON";
                      const accent =
                        device.type === "light"
                          ? "from-amber-400/40 to-amber-500/10"
                          : device.type === "fan"
                            ? "from-sky-400/40 to-sky-500/10"
                            : "from-emerald-400/40 to-emerald-500/10";

                      return (
                        <div
                          key={
                            (device as any)._id
                              ? String((device as any)._id)
                              : `${device.type}-${device.room}-${index}`
                          }
                          className={classNames(
                            "flex flex-col justify-between rounded-xl border border-slate-700/70 bg-slate-950/70 p-4 text-sm shadow-md shadow-black/40 transition",
                            "ring-1 ring-black/20 hover:border-slate-500/80",
                            isOn && "ring-1 ring-emerald-400/60",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-xs uppercase tracking-wide text-slate-400">
                                {device.type === "ac"
                                  ? "Air Conditioner"
                                  : device.type === "fan"
                                    ? "Ceiling Fan"
                                    : "Smart Light"}
                              </p>
                            </div>
                            <div
                              className={classNames(
                                "flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ring-1 ring-black/30",
                                accent,
                                isOn
                                  ? "opacity-100"
                                  : "opacity-40 grayscale contrast-75",
                              )}
                            >
                              <span className="text-xs font-semibold uppercase text-white drop-shadow">
                                {isOn ? "ON" : "OFF"}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 space-y-1.5 text-xs text-slate-300">
                            {device.type === "ac" && (
                              <p>
                                Temperature:{" "}
                                <span className="font-semibold text-slate-50">
                                  {device.temperature ?? "--"}°C
                                </span>
                              </p>
                            )}
                            {device.type === "fan" && (
                              <p>
                                Speed:{" "}
                                <span className="font-semibold text-slate-50">
                                  {device.speed ?? "--"}
                                </span>
                              </p>
                            )}
                            {device.type === "light" && (
                              <p>
                                Brightness:{" "}
                                <span className="font-semibold text-slate-50">
                                  {device.brightness ?? 0}%
                                </span>
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400">
                              Updated:{" "}
                              {new Date(device.updatedAt).toLocaleTimeString()}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="flex flex-col gap-3 rounded-xl bg-slate-950/80 p-4 text-xs ring-1 ring-white/10 sm:text-sm">
            <h2 className="text-sm font-semibold text-slate-50 sm:text-base">
              Voice & System Status
            </h2>
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">
                Last Heard Command
              </p>
              <p className="rounded-md bg-slate-900/80 px-3 py-2 text-sm text-slate-100">
                {lastCommand || "Tap the mic and speak a command…"}
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">
                Type Command (Offline Mode)
              </p>
              <div className="flex gap-2">
                <input
                  value={typedCommand}
                  onChange={(e) => setTypedCommand(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void sendCommand(typedCommand);
                    }
                  }}
                  placeholder='e.g. "Turn on the bedroom light"'
                  className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => void sendCommand(typedCommand)}
                  className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-400"
                >
                  Send
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">
                System Message
              </p>
              <p className="rounded-md bg-slate-900/80 px-3 py-2 text-xs text-slate-200">
                {statusMessage || "Waiting for your voice command."}
              </p>
            </div>
            <div className="mt-2 space-y-1">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">
                Example Commands
              </p>
              <ul className="space-y-1 text-[11px] text-slate-300">
                <li>“Turn on the bedroom light”</li>
                <li>“Turn off the fan”</li>
                <li>“Set AC to 22 degrees”</li>
                <li>“Set fan speed to 3”</li>
                <li>“Increase brightness”</li>
                <li>“What is the AC temperature?”</li>
              </ul>
            </div>
          </aside>
        </section>

        {/* Virtual hardware-style room simulations */}
        <section className="rounded-2xl bg-slate-900/70 p-4 shadow-xl shadow-black/40 ring-1 ring-white/10 sm:p-6">
          <h2 className="text-base font-semibold text-slate-50 sm:text-lg">
            Virtual Room Simulations
          </h2>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            Each room has its own bulb, fan and AC view driven by the same
            device state in MongoDB.
          </p>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {(["bedroom", "living_room", "kitchen"] as const).map((room) => {
              const roomDevices = devicesByRoom[room] ?? [];
              const light = roomDevices.find((d) => d.type === "light");
              const fan = roomDevices.find((d) => d.type === "fan");
              const ac = roomDevices.find((d) => d.type === "ac");

              const brightness = light?.brightness ?? 0;
              const lightOn = light?.status === "ON" && brightness > 0;
              const fanOn = fan?.status === "ON";
              const fanSpeed = fan?.speed ?? 0;
              const acOn = ac?.status === "ON";

              const fanSpinClass = fanOn && fanSpeed > 0 ? "fan-spin" : "";
              const roomTitle =
                room === "living_room"
                  ? "Living Room"
                  : room.charAt(0).toUpperCase() + room.slice(1);

              return (
                <div
                  key={room}
                  className="rounded-2xl border border-slate-700/70 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-4 shadow-md shadow-black/30 ring-1 ring-white/5"
                >
                  <h3 className="text-sm font-semibold text-slate-50">
                    {roomTitle}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-[1.2fr,1fr] lg:grid-cols-1">
                    {/* Room illustration */}
                    <div className="relative flex items-center justify-center rounded-xl bg-slate-950/60 p-4 ring-1 ring-slate-700/70">
                      <div className="relative h-44 w-full max-w-md rounded-xl bg-gradient-to-b from-slate-800 to-slate-950 shadow-inner shadow-black/60">
                        <div className="h-7 w-full rounded-t-xl bg-gradient-to-b from-slate-700 to-slate-900" />

                        {/* Bulb */}
                        <div className="absolute left-1/2 top-2 flex -translate-x-1/2 flex-col items-center">
                          <div className="h-3 w-0.5 bg-slate-500" />
                          <div
                            className="mt-1 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 to-amber-500 shadow-lg"
                            style={{
                              opacity: lightOn ? 1 : 0.2,
                              boxShadow: lightOn
                                ? `0 0 18px rgba(251, 191, 36, ${
                                    0.4 + brightness / 200
                                  })`
                                : "none",
                            }}
                          >
                            <span className="text-[10px] font-semibold text-slate-900">
                              Bulb
                            </span>
                          </div>
                        </div>

                        {/* Fan */}
                        <div className="absolute left-1/2 top-14 flex -translate-x-1/2 flex-col items-center">
                          <div className="h-2.5 w-0.5 bg-slate-500" />
                          <div
                            className={`mt-1 flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-slate-900/90 ${fanSpinClass}`}
                            style={{
                              animationDuration: fanOn
                                ? `${Math.max(
                                    0.4,
                                    1.6 - (fanSpeed || 0) * 0.25,
                                  )}s`
                                : undefined,
                            }}
                          >
                            <div className="relative h-6 w-6">
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="h-1 w-4 rounded-full bg-slate-300" />
                              </div>
                              <div className="absolute inset-0 flex rotate-90 items-center justify-center">
                                <div className="h-1 w-4 rounded-full bg-slate-300" />
                              </div>
                              <div className="absolute inset-0 flex -rotate-45 items-center justify-center">
                                <div className="h-1 w-4 rounded-full bg-slate-300" />
                              </div>
                              <div className="absolute inset-0 flex rotate-45 items-center justify-center">
                                <div className="h-1 w-4 rounded-full bg-slate-300" />
                              </div>
                            </div>
                          </div>
                          <p className="mt-1 text-[10px] text-slate-300">
                            Fan{" "}
                            {fanOn ? `(speed ${fanSpeed || 0})` : "(stopped)"}
                          </p>
                        </div>

                        {/* AC unit */}
                        <div className="absolute bottom-4 right-3 flex flex-col items-end gap-1">
                          <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 shadow-md shadow-black/40">
                            <div className="h-6 w-10 rounded-sm bg-slate-800/90 text-center text-xs font-semibold text-emerald-300">
                              {ac?.temperature ?? "--"}°C
                            </div>
                            <span className="text-[11px] text-slate-200">
                              AC {acOn ? "ON" : "OFF"}
                            </span>
                          </div>
                          <div className="h-1 w-16 rounded-full bg-gradient-to-r from-emerald-400/20 via-cyan-400/40 to-emerald-400/20" />
                        </div>
                      </div>
                    </div>

                    {/* Snapshot */}
                    <div className="space-y-2 rounded-xl border border-slate-700/70 bg-slate-950/85 p-3 text-xs text-slate-200 ring-1 ring-black/20">
                      <p className="text-[11px] text-slate-400">
                        Device snapshot
                      </p>
                      <ul className="space-y-1.5 text-xs">
                        <li>
                          <span className="font-semibold text-amber-300">
                            Light:
                          </span>{" "}
                          {lightOn ? "ON" : "OFF"} — brightness {brightness}%
                        </li>
                        <li>
                          <span className="font-semibold text-sky-300">
                            Fan:
                          </span>{" "}
                          {fanOn ? `ON (speed ${fanSpeed || 0})` : "OFF"}
                        </li>
                        <li>
                          <span className="font-semibold text-emerald-300">
                            AC:
                          </span>{" "}
                          {acOn ? "ON" : "OFF"} —{" "}
                          {ac?.temperature != null
                            ? `${ac.temperature}°C`
                            : "no temperature set"}
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mb-4 rounded-2xl bg-slate-900/70 p-4 shadow-xl shadow-black/40 ring-1 ring-white/5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-50 sm:text-lg">
              Command History
            </h2>
            <p className="text-xs text-slate-400">
              Showing last {logs.length} commands
            </p>
          </div>

          <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/70">
            <table className="min-w-full divide-y divide-slate-800 text-xs sm:text-sm">
              <thead className="bg-slate-900/80 text-slate-300">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Command</th>
                  <th className="hidden px-3 py-2 text-left font-medium sm:table-cell">
                    Intent
                  </th>
                  <th className="hidden px-3 py-2 text-left font-medium sm:table-cell">
                    Device
                  </th>
                  <th className="px-3 py-2 text-left font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {logs.map((log) => (
                  <tr key={log.timestamp + log.commandText}>
                    <td className="max-w-xs px-3 py-2 align-top text-slate-100">
                      {log.commandText}
                      <div className="mt-0.5 text-[11px] text-slate-500 sm:hidden">
                        {log.detectedIntent} • {log.device}
                      </div>
                    </td>
                    <td className="hidden px-3 py-2 align-top text-slate-200 sm:table-cell">
                      {log.detectedIntent}
                    </td>
                    <td className="hidden px-3 py-2 align-top text-slate-200 sm:table-cell">
                      {log.device}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 align-top text-slate-300">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-4 text-center text-slate-400"
                    >
                      No commands yet. Use the microphone to start the
                      simulation.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

