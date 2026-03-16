/**
 * MQTT bridge for Wokwi simulation.
 * Publishes light state to broker so Wokwi ESP32 can receive and control GPIO.
 * Uses HiveMQ public broker (free, no auth) by default.
 */

import mqtt from "mqtt";

const BROKER = process.env.MQTT_BROKER || "mqtt://broker.hivemq.com:1883";
const TOPIC_PREFIX = "home";

let client: mqtt.MqttClient | null = null;

function getClient(): mqtt.MqttClient | null {
  if (client?.connected) return client;
  try {
    client = mqtt.connect(BROKER, {
      reconnectPeriod: 5000,
      connectTimeout: 8000,
    });
    client.on("error", (err) => console.error("[MQTT] Connection error:", err));
    client.on("connect", () => console.log("[MQTT] Connected to broker"));
    return client;
  } catch (err) {
    console.error("[MQTT] Failed to connect:", err);
    return null;
  }
}

/**
 * Publish light state to MQTT so Wokwi simulation can react.
 * Topic: home/{room}/light, Payload: ON | OFF
 */
export function publishLightState(
  room: string,
  status: "ON" | "OFF"
): void {
  const c = getClient();
  if (!c) return;
  const topic = `${TOPIC_PREFIX}/${room}/light`;
  const payload = status;
  c.publish(topic, payload, { qos: 1 }, (err) => {
    if (err) console.error("[MQTT] Publish error:", err);
    else console.log(`[MQTT] Published ${topic} = ${payload}`);
  });
}
