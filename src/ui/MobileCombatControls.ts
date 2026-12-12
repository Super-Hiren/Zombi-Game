import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { WEAPON_CONFIGS, WEAPON_ORDER } from '@/config/weaponConfig';
import type { WeaponId, WeaponSlotIndex } from '@/types/game.types';

export interface MobileCombatCallbacks {
  onReloadRequested: () => void;
  onPickupRequested: () => void;
  onWeaponSelected: (slot: WeaponSlotIndex) => void;
}

interface SlotButtonEntry {
  slot: WeaponSlotIndex;
  id: WeaponId;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

/**
 * Responsive touch combat controls (FIRE, RELOAD, and 1/2/3 weapon switchers)
 * positioned on the right side so the left-side VirtualJoystick stays unobstructed.
 */
export class MobileCombatControls {
  private readonly callbacks: MobileCombatCallbacks;
  private readonly root: Phaser.GameObjects.Container;

  private readonly fireBg: Phaser.GameObjects.Arc;
  private readonly fireLabel: Phaser.GameObjects.Text;
  private readonly fireContainer: Phaser.GameObjects.Container;

  private readonly reloadBg: Phaser.GameObjects.Arc;
  private readonly reloadLabel: Phaser.GameObjects.Text;
  private readonly reloadContainer: Phaser.GameObjects.Container;

  private readonly pickupBg: Phaser.GameObjects.Arc;
  private readonly pickupLabel: Phaser.GameObjects.Text;
  private readonly pickupContainer: Phaser.GameObjects.Container;

  private readonly slotButtons: SlotButtonEntry[] = [];

  private firePointerId: number | null = null;
  private touchVisible = false;
  private controlsEnabled = true;
  private pickupAvailable = false;

  constructor(scene: Phaser.Scene, callbacks: MobileCombatCallbacks) {
    this.callbacks = callbacks;

    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(105);

    // FIRE button (supports press-and-hold)
    this.fireBg = scene.add
      .circle(0, 0, 38, THEME.colors.dangerRed, 0.68)
      .setStrokeStyle(2.5, THEME.colors.dangerRedBright, 0.95)
      .setInteractive({ useHandCursor: true });

    this.fireLabel = scene.add
      .text(0, 0, 'FIRE', {
        fontFamily: THEME.fonts.mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.fireContainer = scene.add.container(0, 0, [this.fireBg, this.fireLabel]);

    this.fireBg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.firePointerId = pointer.id;
      this.fireBg.setFillStyle(THEME.colors.dangerRedBright, 0.95);
    });
    this.fireBg.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.firePointerId) {
        this.releaseFire();
      }
    });
    this.fireBg.on('pointerout', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.firePointerId) {
        this.releaseFire();
      }
    });

    // RELOAD button
    this.reloadBg = scene.add
      .circle(0, 0, 24, THEME.colors.bgSecondary, 0.78)
      .setStrokeStyle(2, THEME.colors.hazardYellow, 0.9)
      .setInteractive({ useHandCursor: true });

    this.reloadLabel = scene.add
      .text(0, 0, 'R', {
        fontFamily: THEME.fonts.mono,
        fontSize: '14px',
        fontStyle: 'bold',
        color: THEME.hex.accentWarning,
      })
      .setOrigin(0.5);

    this.reloadContainer = scene.add.container(0, 0, [this.reloadBg, this.reloadLabel]);
    this.reloadBg.on('pointerdown', () => {
      this.reloadBg.setFillStyle(THEME.colors.hazardYellow, 0.35);
    });
    this.reloadBg.on('pointerup', () => {
      this.reloadBg.setFillStyle(THEME.colors.bgSecondary, 0.78);
      this.callbacks.onReloadRequested();
    });
    this.reloadBg.on('pointerout', () => {
      this.reloadBg.setFillStyle(THEME.colors.bgSecondary, 0.78);
    });

    // PICKUP button (responsive touch interaction for nearby loot/crates)
    this.pickupBg = scene.add
      .circle(0, 0, 26, THEME.colors.bgSecondary, 0.72)
      .setStrokeStyle(2, THEME.colors.steelBorder, 0.75)
      .setInteractive({ useHandCursor: true });

    this.pickupLabel = scene.add
      .text(0, 0, 'PICK', {
        fontFamily: THEME.fonts.mono,
        fontSize: '11px',
        fontStyle: 'bold',
        color: THEME.hex.textMuted,
      })
      .setOrigin(0.5);

    this.pickupContainer = scene.add
      .container(0, 0, [this.pickupBg, this.pickupLabel])
      .setAlpha(0.55);

    this.pickupBg.on('pointerup', () => {
      if (this.controlsEnabled) {
        this.callbacks.onPickupRequested();
      }
    });

    this.root.add([this.fireContainer, this.reloadContainer, this.pickupContainer]);

    // Weapon switch pills (1 / 2 / 3)
    for (const id of WEAPON_ORDER) {
      const cfg = WEAPON_CONFIGS[id];
      const bg = scene.add
        .rectangle(0, 0, 62, 28, THEME.colors.bgSecondary, 0.78)
        .setStrokeStyle(1.5, THEME.colors.steelBorder, 0.9)
        .setInteractive({ useHandCursor: true });

      const label = scene.add
        .text(0, 0, `${cfg.slot} ${cfg.shortLabel.slice(0, 3)}`, {
          fontFamily: THEME.fonts.mono,
          fontSize: '11px',
          fontStyle: 'bold',
          color: THEME.hex.textPrimary,
        })
        .setOrigin(0.5);

      const container = scene.add.container(0, 0, [bg, label]);
      bg.on('pointerup', () => {
        this.callbacks.onWeaponSelected(cfg.slot);
      });

      this.slotButtons.push({ slot: cfg.slot, id, container, bg, label });
      this.root.add(container);
    }

    // Show immediately on touch-capable devices, or reveal dynamically on first touch input
    this.touchVisible = Boolean(scene.sys.game.device.input.touch);
    this.syncVisibility();

    scene.input.on('pointerdown', this.handleAnyPointerDown, this);
    scene.input.on('pointerup', this.handleAnyPointerUp, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', this.handleAnyPointerDown, this);
      scene.input.off('pointerup', this.handleAnyPointerUp, this);
    });

    this.setActiveWeapon('pistol');
    this.resize(scene.scale.width, scene.scale.height);
  }

  public isFireHeld(): boolean {
    return this.controlsEnabled && this.firePointerId !== null;
  }

  public setActiveWeapon(activeId: WeaponId): void {
    for (const entry of this.slotButtons) {
      const isSelected = entry.id === activeId;
      entry.bg.setFillStyle(
        isSelected ? THEME.colors.hazardYellow : THEME.colors.bgSecondary,
        isSelected ? 0.28 : 0.78,
      );
      entry.bg.setStrokeStyle(
        1.5,
        isSelected ? THEME.colors.hazardYellow : THEME.colors.steelBorder,
        0.95,
      );
      entry.label.setColor(isSelected ? THEME.hex.accentWarning : THEME.hex.textPrimary);
    }
  }

  public setPickupAvailable(available: boolean): void {
    if (this.pickupAvailable === available) {
      return;
    }
    this.pickupAvailable = available;

    if (available) {
      this.pickupContainer.setAlpha(1);
      this.pickupBg.setFillStyle(THEME.colors.lootMedkit, 0.32);
      this.pickupBg.setStrokeStyle(2, THEME.colors.lootMedkit, 0.95);
      this.pickupLabel.setColor('#56d364');
    } else {
      this.pickupContainer.setAlpha(0.48);
      this.pickupBg.setFillStyle(THEME.colors.bgSecondary, 0.72);
      this.pickupBg.setStrokeStyle(2, THEME.colors.steelBorder, 0.75);
      this.pickupLabel.setColor(THEME.hex.textMuted);
    }
  }

  public setEnabled(enabled: boolean): void {
    this.controlsEnabled = enabled;
    if (!enabled) {
      this.releaseFire();
    }
    this.syncVisibility();
  }

  public resize(width: number, height: number): void {
    const compact = width < 520;
    const margin = compact ? 18 : 26;

    const fireX = width - margin - 42;
    const fireY = height - margin - 44;
    this.fireContainer.setPosition(fireX, fireY);
    this.reloadContainer.setPosition(fireX - 78, fireY + 12);
    this.pickupContainer.setPosition(fireX - 78, fireY - 52);

    this.slotButtons.forEach((entry, index) => {
      entry.container.setPosition(fireX - 4, fireY - 76 - index * 34);
    });
  }

  private handleAnyPointerDown(pointer: Phaser.Input.Pointer): void {
    if (pointer.wasTouch && !this.touchVisible) {
      this.touchVisible = true;
      this.syncVisibility();
    }
  }

  private handleAnyPointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.firePointerId) {
      this.releaseFire();
    }
  }

  private releaseFire(): void {
    this.firePointerId = null;
    this.fireBg.setFillStyle(THEME.colors.dangerRed, 0.68);
  }

  private syncVisibility(): void {
    this.root.setVisible(this.touchVisible && this.controlsEnabled);
  }
}
