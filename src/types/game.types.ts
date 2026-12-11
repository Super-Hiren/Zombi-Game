/**
 * Core scene keys used across the application.
 */
export const SCENE_KEYS = {
  BOOT: 'BootScene',
  MAIN_MENU: 'MainMenuScene',
  GAME: 'GameScene',
} as const;

export type SceneKey = (typeof SCENE_KEYS)[keyof typeof SCENE_KEYS];

/**
 * Procedural texture registry keys generated during BootScene.
 */
export const TEXTURE_KEYS = {
  PLAYER_SURVIVOR: 'player-survivor',
  ZOMBIE_WALKER: 'zombie-walker',
  GROUND_ASPHALT: 'ground-asphalt',
  CRATE_PROP: 'crate-prop',
  BARRIER_PROP: 'barrier-prop',
  FLASHLIGHT_CONE: 'flashlight-cone',
} as const;

export type TextureKey = (typeof TEXTURE_KEYS)[keyof typeof TEXTURE_KEYS];

export interface Vector2D {
  x: number;
  y: number;
}

export type InputSource = 'keyboard' | 'touch' | 'none';

export interface MovementInput {
  moveX: number;
  moveY: number;
  source: InputSource;
}

export interface PlayerConfig {
  maxHp: number;
  maxSpeed: number;
  acceleration: number;
  drag: number;
  bodyRadius: number;
  rotationLerp: number;
}

export interface HealthState {
  current: number;
  max: number;
  isDead: boolean;
}

export type ZombieAIState = 'idle' | 'chasing' | 'attacking' | 'dead';

export interface ZombieConfig {
  maxHp: number;
  moveSpeed: number;
  bodyRadius: number;
  rotationLerp: number;
  detectionRange: number;
  attackRange: number;
  attackDamage: number;
  attackCooldownMs: number;
}

export interface ZombieSpawnConfig {
  initialCount: number;
  maxZombies: number;
  spawnIntervalMs: number;
  minDistanceFromPlayer: number;
  propClearanceRadius: number;
  maxSpawnAttempts: number;
}

/**
 * Serializable state snapshot suitable for future server-authoritative
 * multiplayer synchronization (e.g., Colyseus schema state).
 */
export interface ZombieSnapshot {
  id: string;
  x: number;
  y: number;
  rotation: number;
  hp: number;
  maxHp: number;
  state: ZombieAIState;
}

export interface CameraConfig {
  followLerpX: number;
  followLerpY: number;
  baseReferenceWidth: number;
  minZoom: number;
  maxZoom: number;
}

export interface WorldConfig {
  width: number;
  height: number;
  gridSize: number;
  perimeterThickness: number;
}

export interface PropPlacement {
  x: number;
  y: number;
  kind: 'crate' | 'barrier';
  angleDeg?: number;
}

export interface GameSettings {
  title: string;
  subtitle: string;
  version: string;
  world: WorldConfig;
  player: PlayerConfig;
  zombies: ZombieConfig;
  zombieSpawn: ZombieSpawnConfig;
  camera: CameraConfig;
}
