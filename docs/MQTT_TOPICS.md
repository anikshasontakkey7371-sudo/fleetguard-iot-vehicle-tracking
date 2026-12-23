# MQTT Topics & Payload Specification

All telemetry uses JSON payloads over MQTT (default port `1883`).

| Topic | Direction | Description |
| --- | --- | --- |
| `vehicle/{deviceId}/location` | Device → Backend | Periodic GPS coordinates, speed, heading, and satellite count |
| `vehicle/{deviceId}/status` | Device → Backend | Online/offline status, battery voltage, security state |
| `vehicle/{deviceId}/heartbeat` | Device → Backend | Periodic keepalive & signal strength |
| `vehicle/{deviceId}/alerts` | Device → Backend | Device-originated alerts |
| `vehicle/{deviceId}/command` | Backend → Device | Simulated security-state commands (`ARMED` / `DISARMED`) |

## Example `location` Payload
```json
{
  "lat": 37.7749,
  "lng": -122.4194,
  "speed": 42.5,
  "heading": 90,
  "satellites": 9,
  "gps_valid": true,
  "simulated": false
}
```
