"use client";

import Vapi from "@vapi-ai/web";
import { useEffect, useMemo, useRef, useState } from "react";

type CallStatus = "idle" | "connecting" | "in_call" | "error";

export default function VapiWidget() {
  const publicKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
  const assistantId = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;

  const ready = Boolean(publicKey && assistantId);
  const vapiRef = useRef<Vapi | null>(null);

  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<CallStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [lastError, setLastError] = useState<string>("");

  const statusLabel = useMemo(() => {
    switch (status) {
      case "idle":
        return "Ready";
      case "connecting":
        return "Connecting…";
      case "in_call":
        return "Live";
      case "error":
        return "Error";
      default:
        return "Ready";
    }
  }, [status]);

  useEffect(() => {
    if (!ready) return;

    const vapi = new Vapi(publicKey!);
    vapiRef.current = vapi;

    const onStart = () => {
      setLastError("");
      setStatus("in_call");
    };
    const onEnd = () => {
      setStatus("idle");
      setMuted(false);
    };
    const onError = (e: unknown) => {
      setStatus("error");
      setLastError(
        e instanceof Error ? e.message : typeof e === "string" ? e : "Unknown error",
      );
    };

    vapi.on("call-start", onStart);
    vapi.on("call-end", onEnd);
    vapi.on("error", onError);

    return () => {
      try {
        vapi.off("call-start", onStart);
        vapi.off("call-end", onEnd);
        vapi.off("error", onError);
        vapi.stop();
      } catch {
        // ignore
      } finally {
        vapiRef.current = null;
      }
    };
  }, [publicKey, ready]);

  async function startOrStop() {
    if (!ready || !vapiRef.current) return;

    if (status === "in_call" || status === "connecting") {
      vapiRef.current.stop();
      return;
    }

    setLastError("");
    setStatus("connecting");
    try {
      await vapiRef.current.start(assistantId!);
    } catch (e) {
      setStatus("error");
      setLastError(
        e instanceof Error ? e.message : typeof e === "string" ? e : "Failed to start call",
      );
    }
  }

  function toggleMute() {
    const vapi = vapiRef.current;
    if (!vapi) return;
    const next = !muted;
    vapi.setMuted(next);
    setMuted(next);
  }

  return (
    <>
      <style>{`
        @keyframes vapiGlow {
          0%, 100% { filter: drop-shadow(0 0 10px rgba(34,211,238,.55)) drop-shadow(0 0 28px rgba(16,185,129,.25)); }
          50% { filter: drop-shadow(0 0 16px rgba(34,211,238,.8)) drop-shadow(0 0 44px rgba(16,185,129,.35)); }
        }
        @keyframes vapiPulse {
          0%, 100% { transform: scale(1); opacity: .65; }
          50% { transform: scale(1.08); opacity: .95; }
        }
      `}</style>

      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col items-end gap-3">
        {open && (
          <div className="w-[320px] rounded-2xl border border-white/10 bg-slate-950/90 p-4 text-slate-100 shadow-2xl shadow-black/60 backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{
                    background:
                      status === "in_call"
                        ? "#22c55e"
                        : status === "connecting"
                          ? "#eab308"
                          : status === "error"
                            ? "#ef4444"
                            : "#94a3b8",
                  }}
                />
                <p className="text-sm font-semibold">Voice Assistant</p>
              </div>
              <button
                type="button"
                className="rounded-full px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>

            <p className="mt-2 text-xs text-slate-300">
              Status: <span className="font-semibold text-slate-100">{statusLabel}</span>
            </p>

            {!ready && (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                Set <span className="font-semibold">NEXT_PUBLIC_VAPI_PUBLIC_KEY</span> and{" "}
                <span className="font-semibold">NEXT_PUBLIC_VAPI_ASSISTANT_ID</span> in your
                environment variables.
              </div>
            )}

            {lastError && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                {lastError}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={!ready}
                onClick={() => void startOrStop()}
                className="flex-1 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === "in_call" || status === "connecting" ? "End" : "Talk"}
              </button>
              <button
                type="button"
                disabled={!ready || status !== "in_call"}
                onClick={toggleMute}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {muted ? "Unmute" : "Mute"}
              </button>
            </div>

            <p className="mt-3 text-[11px] text-slate-400">
              Tip: Say “Turn off the kitchen light” or “Set AC to 22 degrees”.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="relative grid h-16 w-16 place-items-center rounded-full border border-white/10 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950"
          style={{ animation: "vapiGlow 2.2s ease-in-out infinite" }}
          aria-label="Open voice assistant"
          title="Voice assistant"
        >
          <span
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 30% 30%, rgba(34,211,238,.35), transparent 60%), radial-gradient(circle at 70% 70%, rgba(16,185,129,.25), transparent 55%)",
              animation: "vapiPulse 1.8s ease-in-out infinite",
            }}
          />

          <span className="relative grid h-12 w-12 place-items-center rounded-full bg-black/40">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="text-cyan-200"
            >
              <path
                d="M12 14a3 3 0 0 0 3-3V7a3 3 0 0 0-6 0v4a3 3 0 0 0 3 3Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M19 11a7 7 0 0 1-14 0"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M12 18v3"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8 21h8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>
      </div>
    </>
  );
}

