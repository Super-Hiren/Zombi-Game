import type { InventoryItems, InventorySnapshot, LootItemType } from '@/types/game.types';

/**
 * Pure, framework-agnostic inventory & currency state container.
 * Tracks coins separately for future progression alongside stored medkits,
 * reserve ammo sync, and lifetime pickup totals.
 */
export class InventorySystem {
  private coins = 0;
  private readonly items: InventoryItems = {
    medkit: 0,
    pistol_ammo: 0,
    shotgun_ammo: 0,
    rifle_ammo: 0,
  };
  private readonly collectedTotals: Record<LootItemType, number> = {
    pistol_ammo: 0,
    shotgun_ammo: 0,
    rifle_ammo: 0,
    medkit: 0,
    coin: 0,
  };

  public addCoins(amount: number): number {
    if (amount <= 0) {
      return 0;
    }

    this.coins += amount;
    this.collectedTotals.coin += amount;
    return amount;
  }

  public addMedkit(count = 1): number {
    if (count <= 0) {
      return 0;
    }

    this.items.medkit += count;
    this.collectedTotals.medkit += count;
    return count;
  }

  public consumeMedkit(): boolean {
    if (this.items.medkit <= 0) {
      return false;
    }

    this.items.medkit -= 1;
    return true;
  }

  public recordCollected(type: LootItemType, amount: number): void {
    if (amount <= 0) {
      return;
    }

    this.collectedTotals[type] += amount;
  }

  public syncAmmoReserves(pistol: number, shotgun: number, rifle: number): void {
    this.items.pistol_ammo = pistol;
    this.items.shotgun_ammo = shotgun;
    this.items.rifle_ammo = rifle;
  }

  public getCoins(): number {
    return this.coins;
  }

  public getMedkitCount(): number {
    return this.items.medkit;
  }

  public getSnapshot(): InventorySnapshot {
    return {
      coins: this.coins,
      items: { ...this.items },
      collectedTotals: { ...this.collectedTotals },
    };
  }
}
