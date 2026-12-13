export const MULTIPLAYER_ROOM_NAME = 'zombie_survival';
export const MULTIPLAYER_ROOM_CODE_LENGTH = 6;
export const MULTIPLAYER_MAX_PLAYERS = 4;
export const MULTIPLAYER_MOVE_SEND_INTERVAL_MS = 50; // 20 Hz local movement updates
export const MULTIPLAYER_POSITION_EPSILON_PX = 0.5;
export const MULTIPLAYER_ROTATION_EPSILON_RAD = 0.015;

/**
 * Resolves the Colyseus WebSocket endpoint from Vite environment variables
 * with a safe local fallback and automatic wss:// upgrade on HTTPS origins.
 */
export function resolveMultiplayerServerUrl(): string {
  const configured = import.meta.env.VITE_MULTIPLAYER_URL?.trim();
  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';

  if (configured && configured.length > 0) {
    if (
      isHttpsPage &&
      configured.startsWith('ws://') &&
      !configured.startsWith('ws://localhost') &&
      !configured.startsWith('ws://127.0.0.1')
    ) {
      return `wss://${configured.slice('ws://'.length)}`;
    }
    return configured;
  }

  if (typeof window !== 'undefined') {
    const { hostname, host } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'ws://localhost:2567';
    }
    return `${isHttpsPage ? 'wss:' : 'ws:'}//${host}`;
  }

  return 'ws://localhost:2567';
}

export function normalizeClientRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidClientRoomCode(code: string): boolean {
  return new RegExp(`^[A-Z0-9]{${MULTIPLAYER_ROOM_CODE_LENGTH}}$`).test(code);
}

export function sanitizeClientDisplayName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F<>`"'\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
}
