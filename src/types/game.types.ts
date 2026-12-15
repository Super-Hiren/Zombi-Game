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
  GROUND_CONCRETE: 'ground-concrete',
  CRATE_PROP: 'crate-prop',
  BARRIER_PROP: 'barrier-prop',
  CAR_SEDAN_WRECK: 'car-sedan-wreck',
  CAR_TACTICAL_WRECK: 'car-tactical-wreck',
  BUILDING_WALL: 'building-wall',
  DEBRIS_BARREL: 'debris-barrel',
  STREET_LIGHT: 'street-light',
  FLASHLIGHT_CONE: 'flashlight-cone',
  LIGHT_AURA: 'light-aura',
  LIGHT_POOL: 'light-pool',
  BULLET_TRACER: 'bullet-tracer',
  MUZZLE_FLASH: 'muzzle-flash',
  PARTICLE_DOT: 'particle-dot',
  WEAPON_PISTOL: 'weapon-pistol',
  WEAPON_SHOTGUN: 'weapon-shotgun',
  WEAPON_RIFLE: 'weapon-rifle',
  LOOT_PISTOL_AMMO: 'loot-pistol-ammo',
  LOOT_SHOTGUN_AMMO: 'loot-shotgun-ammo',
  LOOT_RIFLE_AMMO: 'loot-rifle-ammo',
  LOOT_MEDKIT: 'loot-medkit',
  LOOT_COIN: 'loot-coin',
  CONTAINER_SUPPLY_CLOSED: 'container-supply-closed',
  CONTAINER_SUPPLY_OPEN: 'container-supply-open',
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
  kind: 'crate' | 'barrier' | 'car_sedan' | 'car_tactical' | 'building_wall' | 'barrel';
  angleDeg?: number;
}

export type WeaponId = 'pistol' | 'shotgun' | 'rifle';

export type WeaponSlotIndex = 1 | 2 | 3;

export interface WeaponConfig {
  id: WeaponId;
  slot: WeaponSlotIndex;
  name: string;
  shortLabel: string;
  damage: number;
  fireRateMs: number;
  bulletSpeed: number;
  bulletRadius: number;
  magazineCapacity: number;
  startingReserveAmmo: number;
  maxReserveAmmo: number;
  reloadDurationMs: number;
  pellets: number;
  spreadDeg: number;
  maxRangePx: number;
  knockbackImpulse: number;
  muzzleOffsetPx: number;
  textureKey: TextureKey;
  tracerTint: number;
}

export interface WeaponRuntimeState {
  id: WeaponId;
  ammoInMag: number;
  reserveAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
}

export interface WeaponSystemSnapshot {
  activeWeaponId: WeaponId;
  weapons: Record<WeaponId, WeaponRuntimeState>;
}

export interface WeaponFireEvent {
  weapon: WeaponConfig;
  anglesRad: number[];
}

export interface CombatInput {
  aimWorldX: number | null;
  aimWorldY: number | null;
  hasExplicitAim: boolean;
  fireHeld: boolean;
  reloadPressed: boolean;
  requestedWeaponSlot: WeaponSlotIndex | null;
  pickupPressed: boolean;
  useMedkitPressed: boolean;
  toggleInventoryPressed: boolean;
}

export type LootItemType =
  | 'pistol_ammo'
  | 'shotgun_ammo'
  | 'rifle_ammo'
  | 'medkit'
  | 'coin';

export interface LootItemConfig {
  type: LootItemType;
  label: string;
  shortLabel: string;
  textureKey: TextureKey;
  pickupRadius: number;
  accentColor: number;
  hexColor: string;
  defaultQuantity: number;
}

export interface LootDropTableEntry {
  type: LootItemType;
  weight: number;
  minQuantity: number;
  maxQuantity: number;
}

export interface LootContainerSpec {
  id: string;
  x: number;
  y: number;
  kind: 'ammo_crate' | 'medical_cache' | 'supply_crate';
  angleDeg?: number;
}

export interface LootItemSnapshot {
  id: string;
  type: LootItemType;
  x: number;
  y: number;
  quantity: number;
  collected: boolean;
}

export interface LootContainerSnapshot {
  id: string;
  kind: LootContainerSpec['kind'];
  x: number;
  y: number;
  opened: boolean;
}

export interface InventoryItems {
  medkit: number;
  pistol_ammo: number;
  shotgun_ammo: number;
  rifle_ammo: number;
}

export interface InventorySnapshot {
  coins: number;
  items: InventoryItems;
  collectedTotals: Record<LootItemType, number>;
}

export interface PickupOutcome {
  accepted: boolean;
  message: string;
  hexColor: string;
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
