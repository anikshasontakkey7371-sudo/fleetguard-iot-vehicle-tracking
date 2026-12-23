#ifndef CONFIG_H
#define CONFIG_H

// Copy this file to config.h and fill in your local credentials.
// NEVER commit config.h with private Wi-Fi or MQTT credentials.

#define WIFI_SSID       "YOUR_WIFI_SSID"
#define WIFI_PASSWORD   "YOUR_WIFI_PASSWORD"

#define MQTT_BROKER     "192.168.1.100"
#define MQTT_PORT       1883
#define MQTT_USERNAME   ""
#define MQTT_PASSWORD   ""

// Unique Device ID registered in FleetGuard Dashboard
#define DEVICE_ID       "ESP32-HW-004"

// Hardware Pin Definitions
#define GPS_RX_PIN      16
#define GPS_TX_PIN      17
#define GPS_BAUD        9600

#define STATUS_LED_PIN  2
#define BUZZER_PIN      15

// Telemetry Intervals (milliseconds)
#define GPS_PUBLISH_INTERVAL_MS       3000
#define HEARTBEAT_INTERVAL_MS         15000

#endif
