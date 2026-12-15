import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { WEAPON_CONFIGS } from '@/config/weaponConfig';
import type { InventorySnapshot } from '@/types/game.types';

export interface InventoryPanelCallbacks {
  onUseMedkit: () => void;
  onCloseRequested: () => void;
}

/**
 * Responsive screen-space inventory panel showing coins (tracked separately),
 * stored medkits (with quick-use action), and current weapon reserve ammo limits.
 */
export class InventoryPanel {
  private readonly root: Phaser.GameObjects.Container;
  private readonly panelBg: Phaser.GameObjects.Rectangle;
  private readonly coinsText: Phaser.GameObjects.Text;
  private readonly medkitText: Phaser.GameObjects.Text;
  private readonly useMedkitBtn: Phaser.GameObjects.Container;
  private readonly useMedkitBg: Phaser.GameObjects.Rectangle;
  private readonly pistolAmmoText: Phaser.GameObjects.Text;
  private readonly shotgunAmmoText: Phaser.GameObjects.Text;
  private readonly rifleAmmoText: Phaser.GameObjects.Text;

  private isOpen: boolean;

  constructor(scene: Phaser.Scene, callbacks: InventoryPanelCallbacks) {
    this.isOpen = scene.scale.width >= 760;

    const panelWidth = 228;
    const panelHeight = 188;

    this.panelBg = scene.add
      .rectangle(0, 0, panelWidth, panelHeight, THEME.colors.bgSecondary, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(1, THEME.colors.steelBorder, 0.95);

    const headerText = scene.add.text(12, 10, 'INVENTORY', {
      fontFamily: THEME.fonts.mono,
      fontSize: '12px',
      fontStyle: 'bold',
      color: THEME.hex.accentWarning,
    });

    const closeText = scene.add
      .text(panelWidth - 12, 10, '[I]', {
        fontFamily: THEME.fonts.mono,
        fontSize: '11px',
        color: THEME.hex.textMuted,
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });

    closeText.on('pointerup', () => callbacks.onCloseRequested());

    // Coins row (tracked separately for future progression)
    this.coinsText = scene.add.text(12, 34, 'COINS: 0', {
      fontFamily: THEME.fonts.mono,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#f4c542',
    });

    // Medkits row + Use button
    this.medkitText = scene.add.text(12, 60, 'MEDKITS: 0', {
      fontFamily: THEME.fonts.mono,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#56d364',
    });

    this.useMedkitBg = scene.add
      .rectangle(0, 0, 64, 20, THEME.colors.lootMedkit, 0.25)
      .setStrokeStyle(1, THEME.colors.lootMedkit, 0.9)
      .setInteractive({ useHandCursor: true });

    const useLabel = scene.add
      .text(0, 0, 'USE [H]', {
        fontFamily: THEME.fonts.mono,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#56d364',
      })
      .setOrigin(0.5);

    this.useMedkitBg.on('pointerup', () => callbacks.onUseMedkit());
    this.useMedkitBtn = scene.add
      .container(panelWidth - 44, 67, [this.useMedkitBg, useLabel])
      .setVisible(false);

    const divider = scene.add
      .rectangle(12, 88, panelWidth - 24, 1, THEME.colors.steelBorder, 0.7)
      .setOrigin(0, 0);

    const ammoHeader = scene.add.text(12, 96, 'RESERVE AMMO', {
      fontFamily: THEME.fonts.mono,
      fontSize: '10px',
      color: THEME.hex.textMuted,
    });

    this.pistolAmmoText = scene.add.text(12, 114, '', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      color: '#ffe08a',
    });

    this.shotgunAmmoText = scene.add.text(12, 134, '', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      color: '#ffb259',
    });

    this.rifleAmmoText = scene.add.text(12, 154, '', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      color: '#9be2ff',
    });

    this.root = scene.add
      .container(0, 0, [
        this.panelBg,
        headerText,
        closeText,
        this.coinsText,
        this.medkitText,
        this.useMedkitBtn,
        divider,
        ammoHeader,
        this.pistolAmmoText,
        this.shotgunAmmoText,
        this.rifleAmmoText,
      ])
      .setScrollFactor(0)
      .setDepth(95)
      .setVisible(this.isOpen);

    this.resize(scene.scale.width, scene.scale.height);
  }

  public toggle(): boolean {
    this.isOpen = !this.isOpen;
    this.root.setVisible(this.isOpen);
    return this.isOpen;
  }

  public setOpen(open: boolean): void {
    this.isOpen = open;
    this.root.setVisible(this.isOpen);
  }

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  public updateSnapshot(snapshot: InventorySnapshot): void {
    this.coinsText.setText(`COINS: ${snapshot.coins}`);
    this.medkitText.setText(`MEDKITS: ${snapshot.items.medkit}`);
    this.useMedkitBtn.setVisible(snapshot.items.medkit > 0);

    this.pistolAmmoText.setText(
      `PISTOL:  ${snapshot.items.pistol_ammo} / ${WEAPON_CONFIGS.pistol.maxReserveAmmo}`,
    );
    this.shotgunAmmoText.setText(
      `SHOTGUN: ${snapshot.items.shotgun_ammo} / ${WEAPON_CONFIGS.shotgun.maxReserveAmmo}`,
    );
    this.rifleAmmoText.setText(
      `RIFLE:   ${snapshot.items.rifle_ammo} / ${WEAPON_CONFIGS.rifle.maxReserveAmmo}`,
    );
  }

  public resize(width: number, height: number): void {
    const compact = width < 520;
    const margin = compact ? 12 : 18;
    const panelWidth = 228;

    if (width < 680) {
      const invScale = compact ? 0.84 : 0.92;
      this.root.setScale(invScale);
      const x = Math.max(margin, width - margin - panelWidth * invScale);
      const y = Math.min(height - 196 * invScale - margin, margin + 48);
      this.root.setPosition(x, Math.max(margin + 46, y));
    } else {
      this.root.setScale(1);
      this.root.setPosition(width - margin - panelWidth, margin + 48);
    }
  }
}
