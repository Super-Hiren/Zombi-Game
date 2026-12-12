import { DEFAULT_WEAPON_ID, WEAPON_CONFIGS, WEAPON_ORDER, WEAPON_SLOT_MAP } from '@/config/weaponConfig';
import type {
  WeaponConfig,
  WeaponFireEvent,
  WeaponId,
  WeaponRuntimeState,
  WeaponSlotIndex,
  WeaponSystemSnapshot,
} from '@/types/game.types';

interface InternalWeaponSlot {
  ammoInMag: number;
  reserveAmmo: number;
}

/**
 * Pure, framework-agnostic weapon state machine managing equipping,
 * fire rate cooldowns, magazine & reserve ammo, spread angles, and reloads.
 * Ready for future server-authoritative multiplayer validation.
 */
export class WeaponSystem {
  private activeWeaponId: WeaponId = DEFAULT_WEAPON_ID;
  private readonly slots = new Map<WeaponId, InternalWeaponSlot>();
  private lastFiredAtMs = -Infinity;
  private isReloading = false;
  private reloadStartedAtMs = 0;
  private reloadEndAtMs = 0;

  constructor(initialWeaponId: WeaponId = DEFAULT_WEAPON_ID) {
    this.activeWeaponId = initialWeaponId;
    for (const id of WEAPON_ORDER) {
      const cfg = WEAPON_CONFIGS[id];
      this.slots.set(id, {
        ammoInMag: cfg.magazineCapacity,
        reserveAmmo: cfg.startingReserveAmmo,
      });
    }
  }

  public update(nowMs: number, canAct: boolean): void {
    if (!canAct) {
      this.cancelReload();
      return;
    }

    if (this.isReloading && nowMs >= this.reloadEndAtMs) {
      this.finishReload();
    }
  }

  public switchWeapon(target: WeaponSlotIndex | WeaponId, canAct: boolean): boolean {
    if (!canAct) {
      return false;
    }

    const nextId = typeof target === 'number' ? WEAPON_SLOT_MAP[target] : target;
    if (!nextId || nextId === this.activeWeaponId) {
      return false;
    }

    this.cancelReload();
    this.activeWeaponId = nextId;
    return true;
  }

  public startReload(nowMs: number, canAct: boolean): boolean {
    if (!canAct || this.isReloading) {
      return false;
    }

    const cfg = this.getActiveConfig();
    const slot = this.getSlot(this.activeWeaponId);
    if (slot.ammoInMag >= cfg.magazineCapacity || slot.reserveAmmo <= 0) {
      return false;
    }

    this.isReloading = true;
    this.reloadStartedAtMs = nowMs;
    this.reloadEndAtMs = nowMs + cfg.reloadDurationMs;
    return true;
  }

  public tryFire(nowMs: number, aimAngleRad: number, canAct: boolean): WeaponFireEvent | null {
    if (!canAct || this.isReloading) {
      return null;
    }

    const cfg = this.getActiveConfig();
    const slot = this.getSlot(this.activeWeaponId);

    if (slot.ammoInMag <= 0) {
      // Auto-initiate reload when attempting to fire an empty mag with reserve ammo left
      if (slot.reserveAmmo > 0) {
        this.startReload(nowMs, canAct);
      }
      return null;
    }

    if (nowMs - this.lastFiredAtMs < cfg.fireRateMs) {
      return null;
    }

    slot.ammoInMag -= 1;
    this.lastFiredAtMs = nowMs;

    const anglesRad = this.computePelletAngles(aimAngleRad, cfg);
    return { weapon: cfg, anglesRad };
  }

  public getActiveConfig(): WeaponConfig {
    return WEAPON_CONFIGS[this.activeWeaponId];
  }

  public getReserveAmmo(weaponId: WeaponId): { current: number; max: number } {
    const slot = this.getSlot(weaponId);
    const cfg = WEAPON_CONFIGS[weaponId];
    return {
      current: slot.reserveAmmo,
      max: cfg.maxReserveAmmo,
    };
  }

  /**
   * Adds reserve ammo to the specified weapon without exceeding maxReserveAmmo.
   * Returns the actual number of rounds added (0 if already at reserve limit).
   */
  public addReserveAmmo(weaponId: WeaponId, amount: number): number {
    if (amount <= 0) {
      return 0;
    }

    const slot = this.getSlot(weaponId);
    const cfg = WEAPON_CONFIGS[weaponId];
    const space = Math.max(0, cfg.maxReserveAmmo - slot.reserveAmmo);
    const added = Math.min(amount, space);

    slot.reserveAmmo += added;
    return added;
  }

  public getActiveState(nowMs: number): WeaponRuntimeState {
    const slot = this.getSlot(this.activeWeaponId);
    let reloadProgress = 0;

    if (this.isReloading) {
      const duration = Math.max(1, this.reloadEndAtMs - this.reloadStartedAtMs);
      reloadProgress = Math.min(1, Math.max(0, (nowMs - this.reloadStartedAtMs) / duration));
    }

    return {
      id: this.activeWeaponId,
      ammoInMag: slot.ammoInMag,
      reserveAmmo: slot.reserveAmmo,
      isReloading: this.isReloading,
      reloadProgress,
    };
  }

  public getSnapshot(nowMs: number): WeaponSystemSnapshot {
    const weapons = {} as Record<WeaponId, WeaponRuntimeState>;
    for (const id of WEAPON_ORDER) {
      const slot = this.getSlot(id);
      const isActive = id === this.activeWeaponId;
      let reloadProgress = 0;
      if (isActive && this.isReloading) {
        const duration = Math.max(1, this.reloadEndAtMs - this.reloadStartedAtMs);
        reloadProgress = Math.min(1, Math.max(0, (nowMs - this.reloadStartedAtMs) / duration));
      }

      weapons[id] = {
        id,
        ammoInMag: slot.ammoInMag,
        reserveAmmo: slot.reserveAmmo,
        isReloading: isActive && this.isReloading,
        reloadProgress,
      };
    }

    return {
      activeWeaponId: this.activeWeaponId,
      weapons,
    };
  }

  private getSlot(id: WeaponId): InternalWeaponSlot {
    const slot = this.slots.get(id);
    if (!slot) {
      throw new Error(`Missing weapon slot state for "${id}"`);
    }
    return slot;
  }

  private cancelReload(): void {
    this.isReloading = false;
    this.reloadStartedAtMs = 0;
    this.reloadEndAtMs = 0;
  }

  private finishReload(): void {
    const cfg = this.getActiveConfig();
    const slot = this.getSlot(this.activeWeaponId);
    const needed = Math.max(0, cfg.magazineCapacity - slot.ammoInMag);
    const transferred = Math.min(needed, slot.reserveAmmo);

    slot.ammoInMag += transferred;
    slot.reserveAmmo -= transferred;
    this.cancelReload();
  }

  private computePelletAngles(aimAngleRad: number, cfg: WeaponConfig): number[] {
    const spreadRad = (cfg.spreadDeg * Math.PI) / 180;

    if (cfg.pellets <= 1) {
      const jitter = (Math.random() - 0.5) * spreadRad;
      return [aimAngleRad + jitter];
    }

    const angles: number[] = [];
    const step = spreadRad / (cfg.pellets - 1);
    const start = -spreadRad / 2;

    for (let i = 0; i < cfg.pellets; i += 1) {
      const baseOffset = start + i * step;
      const jitter = (Math.random() - 0.5) * step * 0.35;
      angles.push(aimAngleRad + baseOffset + jitter);
    }

    return angles;
  }
}
