import { defineRoom, defineServer, WebSocketTransport } from 'colyseus';
import { loadServerEnv } from './config/env.js';
import { ZombieSurvivalRoom } from './rooms/ZombieSurvivalRoom.js';

export const serverEnv = loadServerEnv();

interface HttpRequestLike {
  headers: { origin?: string };
  method: string;
}

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
  status(code: number): {
    end(): void;
    json(body: unknown): void;
  };
}

export const server = defineServer({
  transport: new WebSocketTransport({
    pingInterval: serverEnv.pingIntervalMs,
    pingMaxRetries: serverEnv.pingMaxRetries,
  }),
  rooms: {
    zombie_survival: defineRoom(ZombieSurvivalRoom),
  },
  express: (app) => {
    // Allow cross-origin matchmaking requests from configured browser portal/dev origins
    app.use((req: HttpRequestLike, res: HttpResponseLike, next: () => void) => {
      const origin = req.headers.origin;
      if (origin && (serverEnv.corsOrigins.includes('*') || serverEnv.corsOrigins.includes(origin))) {
        res.setHeader('Access-Control-Allow-Origin', origin);
      } else if (serverEnv.nodeEnv !== 'production') {
        res.setHeader('Access-Control-Allow-Origin', origin ?? '*');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
    });

    app.get('/health', (_req: HttpRequestLike, res: HttpResponseLike) => {
      res.status(200).json({
        ok: true,
        service: 'deadzone-last-survivors-server',
        env: serverEnv.nodeEnv,
        timestamp: Date.now(),
      });
    });
  },
});
