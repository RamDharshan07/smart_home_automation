"use client";

import { Orbitron, Share_Tech_Mono } from "next/font/google";
import { useEffect, useRef, useState } from "react";
import type { Device } from "@/lib/types";

const orbitron = Orbitron({ subsets: ["latin"], weight: ["400", "700", "900"] });
const shareTechMono = Share_Tech_Mono({ subsets: ["latin"], weight: ["400"] });

export default function SimulationPage() {
  const relayOnRef = useRef(false);
  const pulsingRef = useRef(false);
  const cyclesRef = useRef(0);
  const startTimeRef = useRef<number>(Date.now());

  const [relayOn, setRelayOn] = useState(false);
  const [cycles, setCycles] = useState(0);
  const [uptime, setUptime] = useState("00:00");
  const [serialLines, setSerialLines] = useState<
    { time: string; msg: string; type?: "info" | "warn" | "" }[]
  >([
    { time: "[00:00:00]", msg: "ESP32 booting...", type: "info" },
    { time: "[00:00:01]", msg: "GPIO D15 → OUTPUT mode", type: "info" },
    { time: "[00:00:01]", msg: "Relay ready. State: OFF", type: "" },
    { time: "[00:00:02]", msg: "Waiting...", type: "" },
  ]);
  const [devices, setDevices] = useState<Device[]>([]);

  function getTime() {
    const n = new Date();
    return `[${String(n.getHours()).padStart(2, "0")}:${String(
      n.getMinutes(),
    ).padStart(2, "0")}:${String(n.getSeconds()).padStart(2, "0")}]`;
  }

  function logSerial(msg: string, type: "info" | "warn" | "" = "") {
    const t = getTime();
    setSerialLines((prev) => {
      const next = [...prev, { time: t, msg, type }];
      return next.slice(-30);
    });
  }

  function setWire(id: string, on: boolean, cls = "wire-flow") {
    const el = document.getElementById(id);
    if (!el) return;
    if (on) {
      (el as any).style.opacity = "1";
      el.classList.add(cls);
    } else {
      (el as any).style.opacity = "0";
      el.classList.remove(cls);
      el.classList.remove("wire-flow-rev");
    }
  }

  function setRelayState(on: boolean) {
    relayOnRef.current = on;
    setRelayOn(on);

    // ---- SVG DIAGRAM updates ----
    const coil = document.getElementById("relay-coil-rect");
    coil?.setAttribute("fill", on ? "#0077cc" : "#004488");
    if (on) coil?.setAttribute("filter", "url(#fb)");
    else coil?.removeAttribute("filter");

    const inPin = document.getElementById("relay-in-pin");
    inPin?.setAttribute("fill", on ? "#0066aa" : "#003355");

    const noRect = document.getElementById("term-no-rect");
    noRect?.setAttribute("fill", on ? "#005a20" : "#003a12");
    if (on) noRect?.setAttribute("filter", "url(#fg)");
    else noRect?.removeAttribute("filter");

    const ncRect = document.getElementById("term-nc-rect");
    ncRect?.setAttribute("fill", on ? "#3a000a" : "#5a000a");

    const d15Pin = document.getElementById("rpin-d15");
    d15Pin?.setAttribute("fill", on ? "#00d4ff" : "#00aacc");

    const dome = document.getElementById("led-dome-svg");
    const ledLabel = document.getElementById("led-svg-label");
    if (on) {
      dome?.setAttribute("fill", "#ffcc00");
      dome?.setAttribute("filter", "url(#fy)");
      dome?.setAttribute("stroke", "#ff8800");
      ledLabel?.setAttribute("fill", "#ffcc00");
    } else {
      dome?.setAttribute("fill", "#2a2a2a");
      dome?.removeAttribute("filter");
      dome?.setAttribute("stroke", "#555");
      ledLabel?.setAttribute("fill", "#4a7a9b");
    }

    // ---- WIRES ----
    setWire("wsigg", on, "wire-flow");
    setWire("wnog", on, "wire-flow");
    setWire("wreslg", on, "wire-flow");
    setWire("wgndlg", on, "wire-flow-rev");
  }

  // Manual toggle functions removed from UI; the circuit auto-syncs from dashboard state.

  async function fetchDevices() {
    try {
      const res = await fetch("/api/devices", { cache: "no-store" });
      const data = await res.json();
      setDevices(data);
    } catch (err) {
      console.error("Failed to fetch devices for simulation", err);
    }
  }

  useEffect(() => {
    // Init: power + gnd wires always active
    const w3 = document.getElementById("w3v3g");
    const wg = document.getElementById("wgndg");
    const wg2 = document.getElementById("wgnd2g");
    if (w3) (w3 as any).style.opacity = "0.85";
    if (wg) (wg as any).style.opacity = "0.7";
    if (wg2) (wg2 as any).style.opacity = "0.7";
    ["wsigg", "wnog", "wreslg", "wgndlg"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) (el as any).style.opacity = "0";
    });

    // uptime tick
    const uptimeInterval = window.setInterval(() => {
      const e = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const mm = String(Math.floor(e / 60)).padStart(2, "0");
      const ss = String(e % 60).padStart(2, "0");
      setUptime(`${mm}:${ss}`);
    }, 1000);

    // heartbeat messages
    const hb = window.setInterval(() => {
      if (Math.random() > 0.55) {
        logSerial(
          `Heartbeat OK · RSSI: -${Math.floor(Math.random() * 30) + 40} dBm`,
          "info",
        );
      }
    }, 9000);

    // also keep circuit in sync with dashboard state
    fetchDevices();
    const devicesInterval = window.setInterval(fetchDevices, 2000);

    return () => {
      window.clearInterval(uptimeInterval);
      window.clearInterval(hb);
      window.clearInterval(devicesInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drive relay/LED from bedroom light state (dashboard)
  useEffect(() => {
    const bedroomLight = devices.find(
      (d) => d.type === "light" && d.room === "bedroom",
    );
    const wantOn =
      bedroomLight?.status === "ON" && (bedroomLight.brightness ?? 0) > 0;

    if (wantOn !== relayOnRef.current) {
      setRelayState(wantOn);
      logSerial(
        wantOn
          ? "SYNC: Bedroom light ON → D15→HIGH | Relay ENERGIZED | LED ON"
          : "SYNC: Bedroom light OFF → D15→LOW | Relay DE-ENERGIZED | LED OFF",
        "info",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devices]);

  return (
    <div className={shareTechMono.className}>
      <style>{`
  :root {
    --bg:#050a0e; --panel:#0a1520; --border:#1a3a5c;
    --accent:#00d4ff; --accent2:#ff6b00;
    --green:#00ff88; --red:#ff2d55; --yellow:#ffcc00;
    --text:#c8e8ff; --dim:#4a7a9b;
    --glow:0 0 12px #00d4ff66,0 0 30px #00d4ff22;
    --glow-green:0 0 12px #00ff8866,0 0 30px #00ff8822;
  }
  *{margin:0;padding:0;box-sizing:border-box;}
  .sim-body{
    background:var(--bg); color:var(--text);
    min-height:100vh;
    background-image:
      radial-gradient(ellipse at 15% 20%,#00d4ff07 0%,transparent 50%),
      radial-gradient(ellipse at 85% 80%,#ff6b0007 0%,transparent 50%);
  }
  .sim-body::before{
    content:''; position:fixed; inset:0;
    background-image:linear-gradient(#00d4ff05 1px,transparent 1px),linear-gradient(90deg,#00d4ff05 1px,transparent 1px);
    background-size:38px 38px; pointer-events:none; z-index:0;
  }
  .container{position:relative;z-index:1;max-width:1200px;margin:0 auto;padding:24px 20px;}
  header{
    display:flex;align-items:center;justify-content:space-between;
    margin-bottom:24px;padding-bottom:18px;border-bottom:1px solid var(--border);
    animation:fadeDown .5s ease both;
  }
  .logo-area{display:flex;align-items:center;gap:14px;}
  .chip-icon{
    width:46px;height:46px;border:2px solid var(--accent);border-radius:8px;
    display:flex;align-items:center;justify-content:center;font-size:20px;
    background:#00d4ff0a;animation:pulse-border 3s ease-in-out infinite;
  }
  @keyframes pulse-border{
    0%,100%{box-shadow:0 0 12px #00d4ff66,0 0 30px #00d4ff22;border-color:var(--accent);}
    50%{box-shadow:0 0 22px #00d4ffaa,0 0 44px #00d4ff44;border-color:#88eeff;}
  }
  h1{font-family:${orbitron.style.fontFamily};font-size:20px;font-weight:900;letter-spacing:3px;color:#fff;text-shadow:0 0 20px #00d4ff88;}
  .subtitle{font-size:10px;color:var(--dim);letter-spacing:2px;margin-top:2px;}
  .status-badge{
    display:flex;align-items:center;gap:8px;padding:7px 16px;
    border:1px solid var(--green);border-radius:4px;font-size:10px;
    letter-spacing:2px;color:var(--green);background:#00ff8808;
    box-shadow:var(--glow-green);
  }
  .dot{width:7px;height:7px;border-radius:50%;background:var(--green);animation:blink 1.5s ease-in-out infinite;}
  @keyframes blink{0%,100%{opacity:1;}50%{opacity:.3;}}
  @keyframes fadeDown{from{opacity:0;transform:translateY(-12px);}to{opacity:1;transform:translateY(0);}}
  @keyframes fadeUp{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:translateY(0);}}
  .circuit-section{
    background:var(--panel);border:1px solid var(--border);border-radius:12px;
    padding:20px;margin-bottom:18px;position:relative;overflow:hidden;
    animation:fadeUp .5s ease .1s both;
  }
  .circuit-section::before{
    content:'';position:absolute;top:0;left:0;right:0;height:2px;
    background:linear-gradient(90deg,transparent,var(--accent),transparent);opacity:.4;
  }
  .section-label{font-size:10px;letter-spacing:3px;color:var(--dim);margin-bottom:14px;}
  .circuit-svg-wrap{
    background:#020c14;border:1px solid #0e2236;border-radius:8px;
    overflow:hidden;width:100%;
  }
  .circuit-svg-wrap svg{display:block;width:100%;height:auto;}
  @keyframes flow{to{stroke-dashoffset:-20;}}
  @keyframes flow-rev{to{stroke-dashoffset:20;}}
  .wire-flow{stroke-dasharray:10 5;animation:flow .8s linear infinite;}
  .wire-flow-rev{stroke-dasharray:10 5;animation:flow-rev .8s linear infinite;}
  .bottom-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;}
  .panel{
    background:var(--panel);border:1px solid var(--border);border-radius:10px;
    padding:20px;position:relative;overflow:hidden;animation:fadeUp .5s ease both;
  }
  .panel:nth-child(1){animation-delay:.2s;}
  .panel:nth-child(2){animation-delay:.25s;}
  .panel:nth-child(3){animation-delay:.3s;}
  .panel::before{
    content:'';position:absolute;top:0;left:0;right:0;height:2px;
    background:linear-gradient(90deg,transparent,var(--accent),transparent);opacity:.4;
  }
  .panel-label{font-size:10px;letter-spacing:3px;color:var(--dim);margin-bottom:14px;text-transform:uppercase;}
  .relay-toggle-wrap{
    display:flex;flex-direction:column;align-items:center;gap:12px;
    padding:14px;background:#0d1c2e;border-radius:8px;border:1px solid var(--border);
  }
  .toggle-label{font-size:10px;letter-spacing:3px;color:var(--dim);}
  .big-toggle{
    position:relative;width:80px;height:38px;background:#1a2a3a;
    border-radius:19px;border:2px solid var(--border);cursor:pointer;
    transition:all .3s;box-shadow:inset 0 2px 6px #00000060;
  }
  .big-toggle.on{background:#002a40;border-color:var(--accent);box-shadow:inset 0 2px 6px #00000060,var(--glow);}
  .toggle-knob{
    position:absolute;top:3px;left:3px;width:28px;height:28px;border-radius:50%;
    background:linear-gradient(135deg,#4a7a9b,#2a4a6b);
    transition:all .3s cubic-bezier(.34,1.56,.64,1);box-shadow:0 2px 6px #00000080;
  }
  .big-toggle.on .toggle-knob{left:45px;background:linear-gradient(135deg,#00d4ff,#0088cc);box-shadow:0 2px 6px #00000080,0 0 10px #00d4ff88;}
  .relay-status-text{font-family:${orbitron.style.fontFamily};font-size:12px;font-weight:700;letter-spacing:3px;transition:all .3s;}
  .relay-status-text.on{color:var(--accent);text-shadow:var(--glow);}
  .relay-status-text.off{color:var(--dim);}
  .info-grid{display:flex;flex-direction:column;gap:7px;margin-top:12px;}
  .info-row{
    display:flex;justify-content:space-between;align-items:center;
    padding:6px 10px;background:#050a0e;border:1px solid var(--border);
    border-radius:4px;font-size:10px;
  }
  .info-row span:first-child{color:var(--dim);letter-spacing:1px;}
  .led-status-big{display:flex;flex-direction:column;align-items:center;gap:10px;padding:12px;}
  .led-ball{
    width:70px;height:70px;border-radius:50%;
    background:radial-gradient(circle at 35% 35%,#444,#1a1a1a);
    transition:all .4s;cursor:pointer;box-shadow:0 4px 8px #00000060;
  }
  .led-ball.on{
    background:radial-gradient(circle at 35% 35%,#fff8aa,#ffcc00,#ff8800,#884400);
    animation:led-pulse 1.5s ease-in-out infinite;
  }
  @keyframes led-pulse{
    0%,100%{box-shadow:0 0 22px #ffcc0088,0 0 44px #ffaa0066,0 0 66px #ff880044,0 4px 8px #00000060;}
    50%{box-shadow:0 0 32px #ffcc00cc,0 0 60px #ffaa0099,0 4px 8px #00000060;}
  }
  .led-text{font-family:${orbitron.style.fontFamily};font-size:15px;font-weight:700;letter-spacing:4px;}
  .led-text.on{color:var(--yellow);text-shadow:0 0 14px #ffcc0088;}
  .led-text.off{color:var(--dim);}
  .res-label{font-size:9px;color:var(--dim);letter-spacing:1px;padding:5px 10px;border:1px solid var(--border);border-radius:4px;text-align:center;}
  .serial-screen{
    background:#020a06;border:1px solid #1a3a2a;border-radius:6px;
    padding:12px 14px;font-size:10px;line-height:1.9;height:96px;overflow-y:auto;
  }
  .serial-line{display:flex;gap:10px;}
  .serial-time{color:#2a6a4a;}
  .serial-msg{color:#00ff88;}
  .serial-msg.info{color:#00aaff;}
  .serial-msg.warn{color:#ffaa00;}
  .cursor-blink{display:inline-block;width:6px;height:12px;background:var(--green);animation:blink 1s step-end infinite;vertical-align:text-bottom;margin-left:2px;}
  .action-row{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;align-items:center;}
  .btn{
    padding:9px 18px;border-radius:5px;border:none;
    font-family:${shareTechMono.style.fontFamily};font-size:11px;
    letter-spacing:2px;cursor:pointer;transition:all .2s;text-transform:uppercase;
    background:transparent;
  }
  .btn-primary{background:linear-gradient(135deg,#003a5c,#00d4ff30);border:1px solid var(--accent);color:var(--accent);}
  .btn-primary:hover{background:linear-gradient(135deg,#005080,#00d4ff50);box-shadow:0 0 18px #00d4ff88;transform:translateY(-1px);}
  .btn-danger{background:linear-gradient(135deg,#3a0010,#ff2d5530);border:1px solid var(--red);color:var(--red);}
  .btn-danger:hover{box-shadow:0 0 12px #ff2d5566;transform:translateY(-1px);}
  .btn-warn{background:linear-gradient(135deg,#3a1a00,#ff6b0030);border:1px solid var(--accent2);color:var(--accent2);}
  .btn-warn:hover{box-shadow:0 0 12px #ff6b0066;transform:translateY(-1px);}
  .spacer{flex:1;}
  .uptime{font-size:10px;color:var(--dim);letter-spacing:1px;}
  .uptime span{color:var(--accent);}

  @media (max-width: 980px){
    .bottom-grid{grid-template-columns:1fr;gap:12px;}
    header{flex-direction:column;align-items:flex-start;gap:12px;}
  }
      `}</style>

      <div className="sim-body">
        <div className="container">
          <header>
            <div className="logo-area">
              <div className="chip-icon">⚡</div>
              <div>
                <h1>ESP32 RELAY CONTROL</h1>
                <div className="subtitle">
                  ROOM: BEDROOM · GPIO D15 · RELAY MODULE · LED OUTPUT
                </div>
              </div>
            </div>
            <div className="status-badge">
              <div className="dot" />
              DEVICE ONLINE
            </div>
          </header>

          <div className="circuit-section">
            <div className="section-label">
              // LIVE CIRCUIT DIAGRAM · AUTO-SYNCED WITH DASHBOARD (BEDROOM LIGHT)
            </div>
            <div className="action-row" style={{ marginBottom: 14 }}>
              <div className="uptime">
                UP: <span id="uptime-counter">{uptime}</span> · SYNC CYCLES:{" "}
                <span style={{ color: "var(--accent)" }}>{cycles}</span>
              </div>
            </div>
            <div className="circuit-svg-wrap">
              <svg
                id="circuit-svg"
                viewBox="0 0 900 260"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <filter id="fg" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="2.5" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="fo" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="2" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="fb" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="2.5" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter
                    id="fy"
                    x="-100%"
                    y="-100%"
                    width="300%"
                    height="300%"
                  >
                    <feGaussianBlur stdDeviation="4" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <pattern
                    id="grid"
                    width="20"
                    height="20"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M20 0L0 0L0 20"
                      fill="none"
                      stroke="#00d4ff"
                      strokeWidth="0.3"
                      opacity="0.15"
                    />
                  </pattern>
                </defs>

                <rect width="900" height="260" fill="#020c14" />
                <rect width="900" height="260" fill="url(#grid)" />

                {/* Wires */}
                <path
                  id="w3v3b"
                  d="M170,90 H280 V75 H360"
                  fill="none"
                  stroke="#7a3300"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="w3v3g"
                  d="M170,90 H280 V75 H360"
                  fill="none"
                  stroke="#ff8844"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#fo)"
                  className="wire-flow"
                  opacity="0.85"
                />

                <path
                  id="wgndb"
                  d="M170,108 H290 V95 H360"
                  fill="none"
                  stroke="#333"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="wgndg"
                  d="M170,108 H290 V95 H360"
                  fill="none"
                  stroke="#aaa"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="wire-flow"
                  opacity="0.7"
                />

                <path
                  id="wsigb"
                  d="M170,126 H300 V115 H360"
                  fill="none"
                  stroke="#003355"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="wsigg"
                  d="M170,126 H300 V115 H360"
                  fill="none"
                  stroke="#00d4ff"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#fb)"
                  opacity="0"
                  className="wire-flow"
                />

                <path
                  id="wnob"
                  d="M510,75 H545 V122 H580"
                  fill="none"
                  stroke="#0a3a1a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="wnog"
                  d="M510,75 H545 V122 H580"
                  fill="none"
                  stroke="#00ff88"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#fg)"
                  opacity="0"
                  className="wire-flow"
                />

                <path
                  id="wreslb"
                  d="M640,122 H707 V122"
                  fill="none"
                  stroke="#0a3a1a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="wreslg"
                  d="M640,122 H707 V122"
                  fill="none"
                  stroke="#00ff88"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#fg)"
                  opacity="0"
                  className="wire-flow"
                />

                <path
                  id="wgndlb"
                  d="M707,178 V235 H45 V215"
                  fill="none"
                  stroke="#0a3a1a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="wgndlg"
                  d="M707,178 V235 H45 V215"
                  fill="none"
                  stroke="#00ff88"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#fg)"
                  opacity="0"
                  className="wire-flow-rev"
                />

                <path
                  id="wgnd2b"
                  d="M45,200 V215"
                  fill="none"
                  stroke="#333"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="wgnd2g"
                  d="M45,200 V215"
                  fill="none"
                  stroke="#aaa"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.7"
                  className="wire-flow-rev"
                />

                {/* ESP32 */}
                <rect
                  x="30"
                  y="20"
                  width="140"
                  height="180"
                  rx="5"
                  ry="5"
                  fill="#1c1c1c"
                  stroke="#555"
                  strokeWidth="1.5"
                />
                <rect
                  x="35"
                  y="190"
                  width="130"
                  height="8"
                  rx="2"
                  fill="#b8860b"
                  opacity="0.7"
                />
                <text
                  x="100"
                  y="118"
                  textAnchor="middle"
                  fontFamily={`${orbitron.style.fontFamily}, sans-serif`}
                  fontSize="16"
                  fontWeight="700"
                  fill="#aaa"
                  letterSpacing="2"
                >
                  ESP32
                </text>
                <rect
                  x="50"
                  y="128"
                  width="22"
                  height="18"
                  rx="2"
                  fill="#2a2a2a"
                  stroke="#444"
                />
                <rect
                  x="110"
                  y="128"
                  width="32"
                  height="18"
                  rx="2"
                  fill="#222"
                  stroke="#444"
                />

                <g id="left-pins">
                  <rect x="22" y="40" width="10" height="7" rx="1" fill="#777" />
                  <rect
                    x="22"
                    y="54"
                    width="10"
                    height="7"
                    rx="1"
                    fill="#555"
                    id="lpin-gnd"
                  />
                  <rect x="22" y="68" width="10" height="7" rx="1" fill="#555" />
                  <rect x="22" y="82" width="10" height="7" rx="1" fill="#555" />
                  <rect x="22" y="96" width="10" height="7" rx="1" fill="#555" />
                  <rect x="22" y="110" width="10" height="7" rx="1" fill="#555" />
                  <rect x="22" y="124" width="10" height="7" rx="1" fill="#555" />
                  <rect x="22" y="138" width="10" height="7" rx="1" fill="#555" />
                  <rect x="22" y="152" width="10" height="7" rx="1" fill="#555" />
                  <rect x="22" y="166" width="10" height="7" rx="1" fill="#555" />
                </g>
                <text
                  x="20"
                  y="46"
                  textAnchor="end"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#555"
                >
                  VIN
                </text>
                <text
                  x="20"
                  y="60"
                  textAnchor="end"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#777"
                >
                  GND
                </text>

                <g id="right-pins">
                  <rect x="168" y="40" width="10" height="7" rx="1" fill="#555" />
                  <rect x="168" y="54" width="10" height="7" rx="1" fill="#555" />
                  <rect x="168" y="68" width="10" height="7" rx="1" fill="#555" />
                  <rect x="168" y="82" width="10" height="7" rx="1" fill="#555" />
                  <rect x="168" y="96" width="10" height="7" rx="1" fill="#555" />
                  <rect
                    x="168"
                    y="86"
                    width="10"
                    height="7"
                    rx="1"
                    fill="#ff6b00"
                    id="rpin-3v3"
                  />
                  <rect
                    x="168"
                    y="100"
                    width="10"
                    height="7"
                    rx="1"
                    fill="#555"
                    id="rpin-gnd"
                  />
                  <rect
                    x="168"
                    y="114"
                    width="10"
                    height="7"
                    rx="1"
                    fill="#00aacc"
                    id="rpin-d15"
                  />
                  <rect x="168" y="128" width="10" height="7" rx="1" fill="#555" />
                  <rect x="168" y="142" width="10" height="7" rx="1" fill="#555" />
                  <rect x="168" y="156" width="10" height="7" rx="1" fill="#555" />
                </g>
                <text
                  x="180"
                  y="93"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#ff6b00"
                >
                  3V3
                </text>
                <text
                  x="180"
                  y="107"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#888"
                >
                  GND
                </text>
                <text
                  x="180"
                  y="121"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#00aacc"
                  id="d15-label"
                >
                  D15
                </text>

                {/* Relay */}
                <rect
                  x="360"
                  y="30"
                  width="150"
                  height="150"
                  rx="5"
                  fill="#cc0000"
                  stroke="#ff4444"
                  strokeWidth="1.5"
                />
                <rect
                  x="360"
                  y="30"
                  width="150"
                  height="150"
                  rx="5"
                  fill="url(#grid)"
                  opacity="0.15"
                />
                <circle cx="500" cy="44" r="5" fill="#ff2222" id="relay-pwr-led" />
                <circle
                  cx="500"
                  cy="44"
                  r="5"
                  fill="#ff2222"
                  id="relay-pwr-led-g"
                  filter="url(#fg)"
                  opacity="0.8"
                />
                <text
                  x="435"
                  y="68"
                  textAnchor="middle"
                  fontFamily={`${orbitron.style.fontFamily}, sans-serif`}
                  fontSize="13"
                  fontWeight="700"
                  fill="#fff"
                  letterSpacing="1"
                >
                  RELAY
                </text>
                <rect
                  x="395"
                  y="78"
                  width="70"
                  height="45"
                  rx="4"
                  fill="#004488"
                  stroke="#0066cc"
                  strokeWidth="1.5"
                  id="relay-coil-rect"
                />
                <text
                  x="430"
                  y="105"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="10"
                  fill="#aaddff"
                  letterSpacing="1"
                  id="relay-coil-text"
                >
                  COIL
                </text>
                <text
                  x="435"
                  y="140"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="9"
                  fill="#ffaaaa"
                  letterSpacing="1"
                >
                  5V / 10A
                </text>

                <rect
                  x="342"
                  y="68"
                  width="20"
                  height="14"
                  rx="2"
                  fill="#cc6600"
                  stroke="#ff8800"
                  strokeWidth="1"
                />
                <text
                  x="352"
                  y="78"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#ffcc88"
                >
                  VCC
                </text>
                <rect
                  x="342"
                  y="88"
                  width="20"
                  height="14"
                  rx="2"
                  fill="#333"
                  stroke="#666"
                  strokeWidth="1"
                />
                <text
                  x="352"
                  y="98"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#aaa"
                >
                  GND
                </text>
                <rect
                  x="342"
                  y="108"
                  width="20"
                  height="14"
                  rx="2"
                  fill="#003355"
                  stroke="#005599"
                  strokeWidth="1"
                  id="relay-in-pin"
                />
                <text
                  x="352"
                  y="118"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="7"
                  fill="#88ccff"
                  id="relay-in-label"
                >
                  IN
                </text>

                <rect
                  x="508"
                  y="64"
                  width="36"
                  height="22"
                  rx="3"
                  fill="#003a12"
                  stroke="#00ff88"
                  strokeWidth="1.5"
                  id="term-no-rect"
                />
                <text
                  x="526"
                  y="79"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="9"
                  fill="#00ff88"
                  id="term-no-text"
                >
                  NO
                </text>
                <rect
                  x="508"
                  y="90"
                  width="36"
                  height="22"
                  rx="3"
                  fill="#1a2a3a"
                  stroke="#4a7a9b"
                  strokeWidth="1.5"
                />
                <text
                  x="526"
                  y="105"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="9"
                  fill="#4a7a9b"
                >
                  COM
                </text>
                <rect
                  x="508"
                  y="116"
                  width="36"
                  height="22"
                  rx="3"
                  fill="#3a000a"
                  stroke="#ff2d55"
                  strokeWidth="1.5"
                  id="term-nc-rect"
                />
                <text
                  x="526"
                  y="131"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="9"
                  fill="#ff2d55"
                  id="term-nc-text"
                >
                  NC
                </text>

                {/* Resistor */}
                <line x1="562" y1="122" x2="580" y2="122" stroke="#888" strokeWidth="2.5" />
                <line x1="640" y1="122" x2="660" y2="122" stroke="#888" strokeWidth="2.5" />
                <rect
                  x="580"
                  y="112"
                  width="60"
                  height="20"
                  rx="4"
                  fill="#c8811a"
                  stroke="#a0522d"
                  strokeWidth="1"
                />
                <rect x="590" y="112" width="5" height="20" fill="#f5a623" rx="1" />
                <rect x="600" y="112" width="5" height="20" fill="#e00" rx="1" />
                <rect x="610" y="112" width="5" height="20" fill="#f5a623" rx="1" />
                <rect x="628" y="112" width="5" height="20" fill="#c8a000" rx="1" />
                <text
                  x="610"
                  y="146"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="9"
                  fill="#4a7a9b"
                >
                  220Ω
                </text>

                {/* LED */}
                <line x1="660" y1="122" x2="700" y2="122" stroke="#888" strokeWidth="2.5" />
                <line x1="707" y1="168" x2="707" y2="178" stroke="#888" strokeWidth="2.5" />
                <rect x="697" y="148" width="20" height="5" rx="1" fill="#555" />
                <ellipse
                  cx="707"
                  cy="135"
                  rx="14"
                  ry="18"
                  fill="#2a2a2a"
                  stroke="#555"
                  strokeWidth="1"
                  id="led-dome-svg"
                />
                <ellipse cx="703" cy="129" rx="5" ry="6" fill="#ffffff10" id="led-shine" />
                <line x1="703" y1="153" x2="703" y2="168" stroke="#888" strokeWidth="2" />
                <line x1="711" y1="153" x2="711" y2="168" stroke="#888" strokeWidth="2" />
                <text
                  x="707"
                  y="192"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="9"
                  fill="#4a7a9b"
                  id="led-svg-label"
                >
                  LED
                </text>

                {/* GND node */}
                <circle cx="45" cy="210" r="8" fill="#1a1a1a" stroke="#555" strokeWidth="1.5" />
                <text
                  x="45"
                  y="214"
                  textAnchor="middle"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="8"
                  fill="#888"
                >
                  ⏚
                </text>
                <text x="58" y="214" fontFamily={shareTechMono.style.fontFamily} fontSize="8" fill="#555">
                  GND
                </text>

                {/* Labels */}
                <text x="220" y="68" fontFamily={shareTechMono.style.fontFamily} fontSize="8" fill="#ff8844" opacity="0.9">
                  3V3→VCC
                </text>
                <text x="225" y="90" fontFamily={shareTechMono.style.fontFamily} fontSize="8" fill="#888" opacity="0.9">
                  GND→GND
                </text>
                <text x="225" y="110" fontFamily={shareTechMono.style.fontFamily} fontSize="8" fill="#00aadd" opacity="0.9" id="sig-label">
                  D15→IN
                </text>
                <text x="527" y="59" fontFamily={shareTechMono.style.fontFamily} fontSize="8" fill="#2a9a4a" opacity="0.9">
                  NO
                </text>
                <text
                  x="350"
                  y="245"
                  fontFamily={shareTechMono.style.fontFamily}
                  fontSize="8"
                  fill="#2a9a4a"
                  opacity="0.7"
                  id="gnd-loop-label"
                >
                  GND RETURN LOOP
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

