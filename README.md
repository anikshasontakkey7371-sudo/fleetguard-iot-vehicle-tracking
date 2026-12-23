# FleetGuard IoT — Vehicle Tracking & Theft Prevention System

A full-stack IoT vehicle monitoring, live GPS tracking, geofencing, and simulated theft-prevention platform built with **React + Vite + Tailwind CSS + Leaflet + Recharts**, **Node.js + Express + Socket.IO + Aedes MQTT + SQLite**, and **ESP32 + NEO-6M GPS** Arduino firmware.

> **Safety Note:** Remote security-state management (`ARMED` / `DISARMED`) is implemented as a **simulated dashboard & MQTT status feature**. It never directly interrupts a physical vehicle's ignition or engine.

---

## Project Structure

```text
vehicle tracking/
├── backend/                # Express REST API, Socket.IO, embedded Aedes MQTT broker, SQLite DB
├── frontend/               # React + Vite + Tailwind CSS + Leaflet + Recharts dashboard
├── simulator/              # Standalone MQTT GPS telemetry simulator
├── firmware/               # ESP32 + NEO-6M Arduino C++ firmware
├── database/               # SQLite relational schema (schema.sql)
├── docs/                   # API, MQTT topics, and firmware setup docs
├── .env.example            # Environment variable template
└── package.json            # Root convenience scripts
```

---

## Quick Start

### 1. Environment Configuration
Copy `.env.example` to `.env` if you want to customize ports, JWT secrets, or external MQTT brokers (defaults work out of the box):

```bash
cp .env.example .env
```

### 2. Install Dependencies

```bash
npm run install:all
```

*(On Windows PowerShell if script execution policy blocks `npm`, use `npm.cmd`.)*

### 3. Run the Backend (API + Socket.IO + Embedded MQTT Broker)

```bash
npm run dev:backend
```

Backend runs at `http://localhost:5000` with an embedded MQTT broker on `mqtt://localhost:1883`.

### 4. Run the Frontend Dashboard

```bash
npm run dev:frontend
```

Dashboard runs at `http://localhost:5173`.

### 5. Run Simulation Mode

You can start/stop the built-in GPS simulator directly from the **Start Sim** button in the dashboard top bar (after signing in with the demo operator account: `admin@fleetguard.io` / `Admin@1234`), **or** run the standalone simulator process:

```bash
npm run dev:simulator
```

---

## Running Tests & Production Build

```bash
# Run backend unit & integration tests
npm run test:backend

# Build frontend for production
npm run build:frontend
```

---

## Documentation

- [REST API Reference](docs/API.md)
- [MQTT Topics & Payloads](docs/MQTT_TOPICS.md)
- [ESP32 Firmware Setup](docs/FIRMWARE_SETUP.md)
