# DEADZONE: LAST SURVIVORS

Browser-based 2D top-down zombie survival game built with **Phaser 3**, **TypeScript**, **Vite**, and a **Colyseus** Node.js WebSocket server foundation.

## Project Structure

- `src/` — Phaser 3 client (solo gameplay, weapons, zombie AI, loot/inventory, and Colyseus lobby client)
- `server/` — Standalone TypeScript Node.js Colyseus server (`ZombieSurvivalRoom`, max 4 players, room codes, heartbeats)

## Environment Configuration

1. **Client (`.env` in project root, optional for local dev):**
   Copy `.env.example` to `.env`:
   ```env
   VITE_MULTIPLAYER_URL=ws://localhost:2567
   ```
   For production HTTPS deployments, set `VITE_MULTIPLAYER_URL=wss://your-server-domain.com` (never commit secrets).

2. **Server (`server/.env`, optional for local dev):**
   Copy `server/.env.example` to `server/.env`:
   ```env
   NODE_ENV=development
   HOST=0.0.0.0
   PORT=2567
   CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
   PING_INTERVAL_MS=5000
   PING_MAX_RETRIES=3
   ```

## Local Development (1 Server + 2 Clients)

Install dependencies (if not already installed):
```powershell
npm install
npm --prefix server install
```

### Terminal 1 — Start the Colyseus Server
```powershell
cd "D:\Work\Zombi Game"
npm run dev:server
```
Server listens on `ws://localhost:2567` and exposes `GET http://localhost:2567/health`.

### Terminal 2 — Start Vite Client #1
```powershell
cd "D:\Work\Zombi Game"
npm run dev
```
Open `http://localhost:5173` in Browser Window #1.

### Browser Window #2 — Second Local Client
Open a second browser window (or incognito window) at `http://localhost:5173` (or run a second Vite port via `npx vite --port 5174` if testing separate origins; add `http://localhost:5174` to `server/.env` `CORS_ORIGIN`).

## Typechecks & Production Builds

```powershell
# Client typecheck & Vite build
npm run typecheck
npm run build

# Server typecheck & TypeScript build (outputs to server/dist/)
npm run typecheck:server
npm run build:server

# Run compiled production server
npm run start:server
```
