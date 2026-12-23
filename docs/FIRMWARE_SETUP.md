# ESP32 + NEO-6M Firmware Setup

## Hardware Wiring
| NEO-6M Pin | ESP32 Pin |
| --- | --- |
| VCC | 3.3V or 5V (check module regulator) |
| GND | GND |
| TX | GPIO 16 (`GPS_RX_PIN`) |
| RX | GPIO 17 (`GPS_TX_PIN`) |

Status indicators:
- **Status LED**: GPIO 2 (onboard LED)
- **Active Buzzer**: GPIO 15

## Required Arduino Libraries
Install via Arduino Library Manager:
1. `TinyGPSPlus` by Mikal Hart
2. `PubSubClient` by Nick O'Leary
3. `ArduinoJson` by Benoit Blanchon

## Configuration & Flashing
1. Copy `firmware/esp32_vehicle_tracker/config.example.h` to `firmware/esp32_vehicle_tracker/config.h`.
2. Enter your Wi-Fi SSID/password, your backend host's LAN IP as `MQTT_BROKER`, and a matching `DEVICE_ID` registered in the dashboard.
3. Open `firmware/esp32_vehicle_tracker/esp32_vehicle_tracker.ino` in Arduino IDE, select your ESP32 board, and upload.
4. Open Serial Monitor at `115200` baud to verify Wi-Fi, MQTT, and GPS satellite fix logs.
