/*
 * Wokwi ESP32 - Bedroom Light MQTT Subscriber
 *
 * Subscribes to home/bedroom/light from your smart home dashboard.
 * Use voice ("Turn on the bedroom light") or text commands;
 * backend publishes to MQTT -> this simulation turns LED ON/OFF.
 *
 * Broker: broker.hivemq.com (free, public)
 * Topic: home/bedroom/light
 * Payload: ON | OFF
 */

#include <WiFi.h>
#include <MQTT.h>

WiFiClient net;
MQTTClient client;

const char ssid[] = "Wokwi-GUEST";
const char pass[] = "";

const int LED_PIN = 2;  // ESP32 built-in LED (GPIO 2)
const char* MQTT_TOPIC = "home/bedroom/light";

void messageReceived(String& topic, String& payload) {
  Serial.print("MQTT [");
  Serial.print(topic);
  Serial.print("] = ");
  Serial.println(payload);

  if (payload == "ON") {
    digitalWrite(LED_PIN, HIGH);
    Serial.println("-> Light ON");
  } else if (payload == "OFF") {
    digitalWrite(LED_PIN, LOW);
    Serial.println("-> Light OFF");
  }
}

void connect() {
  Serial.print("Connecting WiFi...");
  WiFi.begin(ssid, pass, 6);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" OK");

  Serial.print("Connecting MQTT...");
  client.begin("broker.hivemq.com", net);
  client.onMessage(messageReceived);
  while (!client.connect("wokwi-bedroom-light")) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" OK");

  client.subscribe(MQTT_TOPIC);
  Serial.print("Subscribed to ");
  Serial.println(MQTT_TOPIC);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  connect();
}

void loop() {
  client.loop();
  if (!client.connected()) {
    connect();
  }
  delay(10);
}
