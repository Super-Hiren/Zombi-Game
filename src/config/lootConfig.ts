import { THEME } from '@/config/theme';
import {
  TEXTURE_KEYS,
  type LootContainerSpec,
  type LootDropTableEntry,
  type LootItemConfig,
  type LootItemType,
} from '@/types/game.types';

export const LOOT_SETTINGS = {
  zombieDropChance: 0.72,
  medkitHealAmount: 30,
  containerInteractRadius: 82,
  maxActiveLooseItems: 48,
} as const;

export const LOOT_ITEM_CONFIGS: Record<LootItemType, LootItemConfig> = {
  pistol_ammo: {
    type: 'pistol_ammo',
    label: 'Pistol Ammo',
    shortLabel: 'PISTOL AMMO',
    textureKey: TEXTURE_KEYS.LOOT_PISTOL_AMMO,
    pickupRadius: 64,
    accentColor: THEME.colors.lootPistol,
    hexColor: '#ffe08a',
    defaultQuantity: 10,
  },
  shotgun_ammo: {
    type: 'shotgun_ammo',
    label: 'Shotgun Shells',
    shortLabel: 'SHELLS',
    textureKey: TEXTURE_KEYS.LOOT_SHOTGUN_AMMO,
    pickupRadius: 64,
    accentColor: THEME.colors.lootShotgun,
    hexColor: '#ffb259',
    defaultQuantity: 5,
  },
  rifle_ammo: {
    type: 'rifle_ammo',
    label: 'Rifle Ammo',
    shortLabel: 'RIFLE AMMO',
    textureKey: TEXTURE_KEYS.LOOT_RIFLE_AMMO,
    pickupRadius: 64,
    accentColor: THEME.colors.lootRifle,
    hexColor: '#9be2ff',
    defaultQuantity: 18,
  },
  medkit: {
    type: 'medkit',
    label: 'Field Medkit',
    shortLabel: 'MEDKIT',
    textureKey: TEXTURE_KEYS.LOOT_MEDKIT,
    pickupRadius: 66,
    accentColor: THEME.colors.lootMedkit,
    hexColor: '#56d364',
    defaultQuantity: 1,
  },
  coin: {
    type: 'coin',
    label: 'Scrap Coins',
    shortLabel: 'COINS',
    textureKey: TEXTURE_KEYS.LOOT_COIN,
    pickupRadius: 64,
    accentColor: THEME.colors.lootCoin,
    hexColor: '#f4c542',
    defaultQuantity: 10,
  },
};

export const ZOMBIE_DROP_TABLE: readonly LootDropTableEntry[] = [
  { type: 'coin', weight: 32, minQuantity: 6, maxQuantity: 15 },
  { type: 'pistol_ammo', weight: 24, minQuantity: 8, maxQuantity: 14 },
  { type: 'shotgun_ammo', weight: 16, minQuantity: 4, maxQuantity: 7 },
  { type: 'rifle_ammo', weight: 16, minQuantity: 12, maxQuantity: 22 },
  { type: 'medkit', weight: 12, minQuantity: 1, maxQuantity: 1 },
];

/**
 * Static supply containers positioned clear of existing road barriers/crates
 * and perimeter boundaries.
 */
export const STATIC_LOOT_CONTAINERS: readonly LootContainerSpec[] = [
  { id: 'crate-center-nw', x: 1030, y: 805, kind: 'supply_crate', angleDeg: 6 },
  { id: 'crate-center-se', x: 1370, y: 995, kind: 'medical_cache', angleDeg: -5 },
  { id: 'crate-west-road', x: 560, y: 830, kind: 'ammo_crate', angleDeg: 0 },
  { id: 'crate-east-road', x: 1840, y: 970, kind: 'ammo_crate', angleDeg: 8 },
  { id: 'crate-north-lane', x: 1130, y: 360, kind: 'medical_cache', angleDeg: -10 },
  { id: 'crate-south-lane', x: 1270, y: 1440, kind: 'supply_crate', angleDeg: 4 },
  { id: 'crate-nw-sector', x: 380, y: 340, kind: 'supply_crate', angleDeg: 15 },
  { id: 'crate-se-sector', x: 2020, y: 1460, kind: 'ammo_crate', angleDeg: -12 },
];
