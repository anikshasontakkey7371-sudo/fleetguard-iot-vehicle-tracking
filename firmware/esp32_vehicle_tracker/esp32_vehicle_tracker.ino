/*
 * FleetGuard IoT — ESP32 + NEO-6M GPS Vehicle Tracker Firmware
 *
 * Features:
 * - NEO-6M UART GPS parsing via TinyGPSPlus
 * - Wi-Fi & MQTT auto-reconnection
 * - Periodic GPS location, speed, and heartbeat publishing
 * - Buzzer & LED status indicators for connectivity & security state
 * - Safe monitoring-only design (no physical ignition interruption)
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <TinyGPSPlus.h>
#include <ArduinoJson.h>
#include "config.h"

TinyGPSPlus gps;
HardwareSerial gpsSerial(2);
WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

unsigned long lastGpsPublish = 0;
unsigned long lastHeartbeat = 0;
String securityState = "DISARMED";

String topicLocation  = String("vehicle/") + DEVICE_ID + "/location";
String topicStatus    = String("vehicle/") + DEVICE_ID + "/status";
String topicHeartbeat = String("vehicle/") + DEVICE_ID + "/heartbeat";
String topicAlerts    = String("vehicle/") + DEVICE_ID + "/alerts";
String topicCommand   = String("vehicle/") + DEVICE_ID + "/command";

void blinkLed(int times, int delayMs) {
  for (int i = 0; i < times; i++) {
    digitalWrite(STATUS_LED_PIN, HIGH);
    delay(delayMs);
    digitalWrite(STATUS_LED_PIN, LOW);
    delay(delayMs);
  }
}

void beepBuzzer(int durationMs) {
  digitalWrite(BUZZER_PIN, HIGH);
  delay(durationMs);
  digitalWrite(BUZZER_PIN, LOW);
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<256> doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.println("[MQTT] Failed to parse command JSON");
    return;
  }

  const char* cmdType = doc["type"];
  if (cmdType && strcmp(cmdType, "SECURITY_STATE") == 0) {
    const char* nextState = doc["security_state"];
    if (nextState) {
      securityState = String(nextState);
      Serial.printf("[SECURITY] State updated to: %s (monitoring only)\n", securityState.c_str());
      beepBuzzer(120);
      blinkLed(2, 100);
    }
  }
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.printf("[WiFi] Connecting to %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 15000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WiFi] Connected! IP: %s\n", WiFi.localIP().toString().c_str());
    digitalWrite(STATUS_LED_PIN, HIGH);
  } else {
    Serial.println("\n[WiFi] Connection timeout, will retry...");
    digitalWrite(STATUS_LED_PIN, LOW);
  }
}

void connectMQTT() {
  if (mqttClient.connected() || WiFi.status() != WL_CONNECTED) return;

  Serial.printf("[MQTT] Connecting to %s:%d...\n", MQTT_BROKER, MQTT_PORT);
  String clientId = String("fleetguard-") + DEVICE_ID;

  bool connected = false;
  if (strlen(MQTT_USERNAME) > 0) {
    connected = mqttClient.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD);
  } else {
    connected = mqttClient.connect(clientId.c_str());
  }

  if (connected) {
    Serial.println("[MQTT] Connected!");
    mqttClient.subscribe(topicCommand.c_str());

    StaticJsonDocument<192> statusDoc;
    statusDoc["status"] = "online";
    statusDoc["security_state"] = securityState;
    statusDoc["simulated"] = false;
    char buf[192];
    serializeJson(statusDoc, buf);
    mqttClient.publish(topicStatus.c_str(), buf, true);
  } else {
    Serial.printf("[MQTT] Connect failed, rc=%d\n", mqttClient.state());
  }
}

void publishGpsTelemetry() {
  if (!gps.location.isValid()) {
    Serial.println("[GPS] Waiting for valid satellite fix...");
    return;
  }

  double lat = gps.location.lat();
  double lng = gps.location.lng();
  double speedKmh = gps.speed.isValid() ? gps.speed.kmph() : 0.0;
  double heading = gps.course.isValid() ? gps.course.deg() : 0.0;
  int sats = gps.satellites.isValid() ? gps.satellites.value() : 0;

  StaticJsonDocument<256> doc;
  doc["lat"] = lat;
  doc["lng"] = lng;
  doc["speed"] = speedKmh;
  doc["heading"] = heading;
  doc["satellites"] = sats;
  doc["gps_valid"] = true;
  doc["simulated"] = false;

  char payload[256];
  serializeJson(doc, payload);
  mqttClient.publish(topicLocation.c_str(), payload);
  Serial.printf("[GPS] Published: %.6f, %.6f | %.1f km/h | sats=%d\n", lat, lng, speedKmh, sats);
}

void publishHeartbeat() {
  StaticJsonDocument<128> doc;
  doc["status"] = "online";
  doc["simulated"] = false;
  doc["rssi"] = WiFi.RSSI();

  char payload[128];
  serializeJson(doc, payload);
  mqttClient.publish(topicHeartbeat.c_str(), payload);
}

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(STATUS_LED_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  gpsSerial.begin(GPS_BAUD, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);

  connectWiFi();
  connectMQTT();
}

void loop() {
  connectWiFi();
  connectMQTT();
  mqttClient.loop();

  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }

  unsigned long now = millis();
  if (now - lastGpsPublish >= GPS_PUBLISH_INTERVAL_MS) {
    lastGpsPublish = now;
    if (mqttClient.connected()) {
      publishGpsTelemetry();
    }
  }

  if (now - lastHeartbeat >= HEARTBEAT_INTERVAL_MS) {
    lastHeartbeat = now;
    if (mqttClient.connected()) {
      publishHeartbeat();
    }
  }
}
