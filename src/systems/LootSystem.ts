import Phaser from 'phaser';
import {
  LOOT_ITEM_CONFIGS,
  LOOT_SETTINGS,
  STATIC_LOOT_CONTAINERS,
  ZOMBIE_DROP_TABLE,
} from '@/config/lootConfig';
import { LootContainer } from '@/entities/LootContainer';
import { LootItem } from '@/entities/LootItem';
import type { HealthComponent } from '@/systems/HealthSystem';
import type { InventorySystem } from '@/systems/InventorySystem';
import type { WeaponSystem } from '@/systems/WeaponSystem';
import type {
  LootContainerSpec,
  LootItemType,
  PickupOutcome,
  WeaponId,
  WorldConfig,
} from '@/types/game.types';

export type NearbyInteractable =
  | { kind: 'item'; item: LootItem; promptText: string }
  | { kind: 'container'; container: LootContainer; promptText: string };

const AMMO_TYPE_TO_WEAPON: Partial<Record<LootItemType, WeaponId>> = {
  pistol_ammo: 'pistol',
  shotgun_ammo: 'shotgun',
  rifle_ammo: 'rifle',
};

/**
 * Coordinates zombie loot drops, static map supply containers, nearby pickup
 * detection, and collection resolution into WeaponSystem, HealthComponent, and InventorySystem.
 */
export class LootSystem {
  public readonly containersGroup: Phaser.Physics.Arcade.StaticGroup;

  private readonly scene: Phaser.Scene;
  private readonly world: WorldConfig;
  private items: LootItem[] = [];
  private containers: LootContainer[] = [];
  private nextItemId = 1;

  constructor(scene: Phaser.Scene, world: WorldConfig) {
    this.scene = scene;
    this.world = world;
    this.containersGroup = scene.physics.add.staticGroup();
  }

  public spawnStaticContainers(): void {
    for (const spec of STATIC_LOOT_CONTAINERS) {
      const container = new LootContainer(
        this.scene,
        spec,
        LOOT_SETTINGS.containerInteractRadius,
      );
      this.containersGroup.add(container);
      this.containers.push(container);
    }
  }

  public rollAndSpawnZombieDrop(x: number, y: number): LootItem | null {
    if (Math.random() > LOOT_SETTINGS.zombieDropChance) {
      return null;
    }

    const totalWeight = ZOMBIE_DROP_TABLE.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * totalWeight;
    let selected = ZOMBIE_DROP_TABLE[0];

    for (const entry of ZOMBIE_DROP_TABLE) {
      roll -= entry.weight;
      if (roll <= 0) {
        selected = entry;
        break;
      }
    }

    const quantity = Phaser.Math.Between(selected.minQuantity, selected.maxQuantity);
    const angle = Math.random() * Math.PI * 2;
    const dist = Phaser.Math.Between(12, 26);

    return this.spawnLootItem(
      selected.type,
      x + Math.cos(angle) * dist,
      y + Math.sin(angle) * dist,
      quantity,
      x,
      y,
    );
  }

  public spawnLootItem(
    type: LootItemType,
    x: number,
    y: number,
    quantity?: number,
    popFromX?: number,
    popFromY?: number,
  ): LootItem {
    // Enforce cap so uncollected drops never accumulate without bound
    while (this.items.length >= LOOT_SETTINGS.maxActiveLooseItems) {
      const oldest = this.items.shift();
      oldest?.destroy();
    }

    const cfg = LOOT_ITEM_CONFIGS[type];
    const safePadding = this.world.perimeterThickness + 34;
    const clampedX = Phaser.Math.Clamp(x, safePadding, this.world.width - safePadding);
    const clampedY = Phaser.Math.Clamp(y, safePadding, this.world.height - safePadding);

    const item = new LootItem(
      this.scene,
      `loot-${this.nextItemId++}`,
      clampedX,
      clampedY,
      cfg,
      quantity ?? cfg.defaultQuantity,
    );

    if (popFromX !== undefined && popFromY !== undefined) {
      item.playPopFrom(popFromX, popFromY);
    }

    this.items.push(item);
    return item;
  }

  public getNearestInteractable(
    playerX: number,
    playerY: number,
    isTouch: boolean,
  ): NearbyInteractable | null {
    const keyHint = isTouch ? 'PICKUP' : 'E';

    let nearestItem: LootItem | null = null;
    let bestItemDistSq = Infinity;

    for (const item of this.items) {
      if (!item.isWithinPickupRange(playerX, playerY)) {
        continue;
      }
      const distSq = item.distanceSqTo(playerX, playerY);
      if (distSq < bestItemDistSq) {
        bestItemDistSq = distSq;
        nearestItem = item;
      }
    }

    if (nearestItem) {
      const qtySuffix = nearestItem.itemType === 'medkit' ? '' : ` (+${nearestItem.quantity})`;
      return {
        kind: 'item',
        item: nearestItem,
        promptText: `[${keyHint}] PICK UP ${nearestItem.config.shortLabel}${qtySuffix}`,
      };
    }

    let nearestContainer: LootContainer | null = null;
    let bestContainerDistSq = Infinity;

    for (const container of this.containers) {
      if (!container.isWithinInteractRange(playerX, playerY)) {
        continue;
      }
      const distSq = container.distanceSqTo(playerX, playerY);
      if (distSq < bestContainerDistSq) {
        bestContainerDistSq = distSq;
        nearestContainer = container;
      }
    }

    if (nearestContainer) {
      const label =
        nearestContainer.kind === 'medical_cache'
          ? 'MEDICAL CACHE'
          : nearestContainer.kind === 'ammo_crate'
            ? 'AMMO CRATE'
            : 'SUPPLY CRATE';
      return {
        kind: 'container',
        container: nearestContainer,
        promptText: `[${keyHint}] OPEN ${label}`,
      };
    }

    return null;
  }

  public tryInteract(
    playerX: number,
    playerY: number,
    isPlayerAlive: boolean,
    playerHealth: HealthComponent,
    weaponSystem: WeaponSystem,
    inventorySystem: InventorySystem,
  ): PickupOutcome | null {
    if (!isPlayerAlive) {
      return null;
    }

    const interactable = this.getNearestInteractable(playerX, playerY, false);
    if (!interactable) {
      return null;
    }

    if (interactable.kind === 'container') {
      if (!interactable.container.tryOpen()) {
        return null;
      }
      this.spawnContainerContents(interactable.container, playerX, playerY);
      return {
        accepted: true,
        message: 'CRATE OPENED',
        hexColor: '#d99b26',
      };
    }

    return this.collectItem(
      interactable.item,
      playerHealth,
      weaponSystem,
      inventorySystem,
    );
  }

  public useStoredMedkit(
    isPlayerAlive: boolean,
    playerHealth: HealthComponent,
    inventorySystem: InventorySystem,
  ): PickupOutcome | null {
    if (!isPlayerAlive || inventorySystem.getMedkitCount() <= 0) {
      return null;
    }

    if (playerHealth.current >= playerHealth.max) {
      return {
        accepted: false,
        message: 'HP ALREADY FULL',
        hexColor: '#8b949e',
      };
    }

    if (!inventorySystem.consumeMedkit()) {
      return null;
    }

    const healed = playerHealth.heal(LOOT_SETTINGS.medkitHealAmount);
    return {
      accepted: true,
      message: `+${Math.round(healed)} HP (MEDKIT)`,
      hexColor: LOOT_ITEM_CONFIGS.medkit.hexColor,
    };
  }

  private collectItem(
    item: LootItem,
    playerHealth: HealthComponent,
    weaponSystem: WeaponSystem,
    inventorySystem: InventorySystem,
  ): PickupOutcome | null {
    if (item.isCollected || !item.active) {
      return null;
    }

    const weaponId = AMMO_TYPE_TO_WEAPON[item.itemType];
    if (weaponId) {
      const added = weaponSystem.addReserveAmmo(weaponId, item.quantity);
      if (added <= 0) {
        return {
          accepted: false,
          message: `${item.config.shortLabel} FULL`,
          hexColor: '#d99b26',
        };
      }

      item.markCollected((collectedItem) => this.removeItem(collectedItem));
      inventorySystem.recordCollected(item.itemType, added);
      this.syncInventoryAmmo(weaponSystem, inventorySystem);
      return {
        accepted: true,
        message: `+${added} ${item.config.shortLabel}`,
        hexColor: item.config.hexColor,
      };
    }

    if (item.itemType === 'medkit') {
      item.markCollected((collectedItem) => this.removeItem(collectedItem));

      if (playerHealth.current < playerHealth.max) {
        const healed = playerHealth.heal(LOOT_SETTINGS.medkitHealAmount);
        inventorySystem.recordCollected('medkit', item.quantity);
        return {
          accepted: true,
          message: `+${Math.round(healed)} HP (MEDKIT)`,
          hexColor: item.config.hexColor,
        };
      }

      inventorySystem.addMedkit(item.quantity);
      return {
        accepted: true,
        message: `+${item.quantity} MEDKIT STORED`,
        hexColor: item.config.hexColor,
      };
    }

    if (item.itemType === 'coin') {
      item.markCollected((collectedItem) => this.removeItem(collectedItem));
      const added = inventorySystem.addCoins(item.quantity);
      return {
        accepted: true,
        message: `+${added} COINS`,
        hexColor: item.config.hexColor,
      };
    }

    return null;
  }

  public syncInventoryAmmo(
    weaponSystem: WeaponSystem,
    inventorySystem: InventorySystem,
  ): void {
    inventorySystem.syncAmmoReserves(
      weaponSystem.getReserveAmmo('pistol').current,
      weaponSystem.getReserveAmmo('shotgun').current,
      weaponSystem.getReserveAmmo('rifle').current,
    );
  }

  private spawnContainerContents(
    container: LootContainer,
    playerX: number,
    playerY: number,
  ): void {
    const baseAngle = Math.atan2(playerY - container.y, playerX - container.x);
    const drops = this.getDropsForContainerKind(container.kind);

    drops.forEach((drop, idx) => {
      const spreadAngle = baseAngle + (idx === 0 ? -0.42 : 0.42);
      const dist = 48;
      this.spawnLootItem(
        drop.type,
        container.x + Math.cos(spreadAngle) * dist,
        container.y + Math.sin(spreadAngle) * dist,
        drop.quantity,
        container.x,
        container.y,
      );
    });
  }

  private getDropsForContainerKind(
    kind: LootContainerSpec['kind'],
  ): Array<{ type: LootItemType; quantity: number }> {
    if (kind === 'medical_cache') {
      return [
        { type: 'medkit', quantity: 1 },
        { type: 'coin', quantity: Phaser.Math.Between(10, 18) },
      ];
    }

    if (kind === 'ammo_crate') {
      const primaryType: LootItemType = Math.random() < 0.5 ? 'rifle_ammo' : 'shotgun_ammo';
      return [
        { type: primaryType, quantity: primaryType === 'rifle_ammo' ? 24 : 6 },
        { type: 'pistol_ammo', quantity: 12 },
      ];
    }

    return [
      { type: Math.random() < 0.5 ? 'shotgun_ammo' : 'rifle_ammo', quantity: 12 },
      { type: 'coin', quantity: Phaser.Math.Between(8, 16) },
    ];
  }

  private removeItem(item: LootItem): void {
    this.items = this.items.filter((entry) => entry !== item);
    if (item.scene) {
      item.destroy();
    }
  }

  public destroy(): void {
    for (const item of [...this.items]) {
      item.destroy();
    }
    this.items = [];

    for (const container of [...this.containers]) {
      container.destroy();
    }
    this.containers = [];

    if (this.containersGroup.children) {
      this.containersGroup.destroy(true);
    }
  }
}
