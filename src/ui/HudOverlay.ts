import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { WEAPON_CONFIGS, WEAPON_ORDER } from '@/config/weaponConfig';
import type { WeaponConfig, WeaponId, WeaponRuntimeState, WeaponSlotIndex } from '@/types/game.types';

export interface HudCallbacks {
  onMenuRequested: () => void;
  onRetryRequested?: () => void;
  onWeaponSelected?: (slot: WeaponSlotIndex) => void;
  onInventoryToggle?: () => void;
}

interface WeaponPillEntry {
  slot: WeaponSlotIndex;
  id: WeaponId;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

/**
 * Responsive screen-space HUD overlay displaying sector metadata,
 * player health bar, damage feedback, hostile count, active weapon/ammo,
 * and adaptive controls hints.
 */
export class HudOverlay {
  private readonly scene: Phaser.Scene;
  private readonly callbacks: HudCallbacks;

  private readonly statusPanel: Phaser.GameObjects.Container;
  private readonly statusBg: Phaser.GameObjects.Rectangle;
  private readonly sectorText: Phaser.GameObjects.Text;
  private readonly telemetryText: Phaser.GameObjects.Text;
  private readonly healthLabel: Phaser.GameObjects.Text;
  private readonly healthBarBg: Phaser.GameObjects.Rectangle;
  private readonly healthBarFill: Phaser.GameObjects.Rectangle;
  private readonly hostilesText: Phaser.GameObjects.Text;

  private readonly weaponPanel: Phaser.GameObjects.Container;
  private readonly weaponBg: Phaser.GameObjects.Rectangle;
  private readonly weaponNameText: Phaser.GameObjects.Text;
  private readonly ammoText: Phaser.GameObjects.Text;
  private readonly reloadStatusText: Phaser.GameObjects.Text;
  private readonly reloadBarBg: Phaser.GameObjects.Rectangle;
  private readonly reloadBarFill: Phaser.GameObjects.Rectangle;
  private readonly weaponPills: WeaponPillEntry[] = [];

  private readonly damageVignette: Phaser.GameObjects.Rectangle;
  private readonly menuButton: Phaser.GameObjects.Container;
  private readonly invButton: Phaser.GameObjects.Container;
  private readonly interactionPromptText: Phaser.GameObjects.Text;
  private readonly pickupToastText: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;
  private downOverlay?: Phaser.GameObjects.Container;
  private disconnectOverlay?: Phaser.GameObjects.Container;

  private currentBarMaxWidth = 224;
  private lastHealthRatio = 1;
  private weaponBarWidth = 224;

  constructor(scene: Phaser.Scene, callbacks: HudCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;

    // Screen-edge red flash for player damage feedback
    this.damageVignette = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, THEME.colors.dangerRed, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(85);

    // Top-left status panel (dark tactical glass with left accent bar)
    this.statusBg = scene.add
      .rectangle(0, 0, 264, 112, THEME.colors.bgSecondary, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, THEME.colors.steelBorder, 0.95);

    const statusAccent = scene.add
      .rectangle(0, 0, 4, 112, THEME.colors.hazardYellow, 0.95)
      .setOrigin(0, 0);

    this.sectorText = scene.add.text(14, 10, 'SECTOR 04 // RECON', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      fontStyle: 'bold',
      color: THEME.hex.accentWarning,
    });

    this.healthLabel = scene.add.text(14, 30, 'HP  100 / 100', {
      fontFamily: THEME.fonts.mono,
      fontSize: '13px',
      fontStyle: 'bold',
      color: THEME.hex.textPrimary,
    });

    this.healthBarBg = scene.add
      .rectangle(14, 50, this.currentBarMaxWidth, 12, 0x161c24, 1)
      .setOrigin(0, 0)
      .setStrokeStyle(1, THEME.colors.steelBorder, 0.95);

    this.healthBarFill = scene.add
      .rectangle(15, 51, this.currentBarMaxWidth - 2, 10, THEME.colors.healthGood, 1)
      .setOrigin(0, 0);

    this.hostilesText = scene.add.text(14, 70, 'HOSTILES: 0 / 20  •  COINS: 0', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      fontStyle: 'bold',
      color: THEME.hex.accentDanger,
    });

    this.telemetryText = scene.add.text(14, 88, 'POS: 0, 0  •  SPD: 0', {
      fontFamily: THEME.fonts.mono,
      fontSize: '10px',
      color: THEME.hex.textMuted,
    });

    this.statusPanel = scene.add
      .container(18, 18, [
        this.statusBg,
        statusAccent,
        this.sectorText,
        this.healthLabel,
        this.healthBarBg,
        this.healthBarFill,
        this.hostilesText,
        this.telemetryText,
      ])
      .setScrollFactor(0)
      .setDepth(90);

    // Weapon & Ammo Panel
    this.weaponBg = scene.add
      .rectangle(0, 0, 264, 90, THEME.colors.bgSecondary, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, THEME.colors.steelBorder, 0.95);

    const weaponAccent = scene.add
      .rectangle(0, 0, 4, 90, THEME.colors.steelBorder, 0.95)
      .setOrigin(0, 0);

    this.weaponNameText = scene.add.text(14, 10, 'M9 TACTICAL PISTOL', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      fontStyle: 'bold',
      color: THEME.hex.accentWarning,
    });

    this.ammoText = scene.add.text(14, 28, '12 / 84', {
      fontFamily: THEME.fonts.mono,
      fontSize: '21px',
      fontStyle: 'bold',
      color: THEME.hex.textPrimary,
    });

    this.reloadStatusText = scene.add
      .text(250, 35, '', {
        fontFamily: THEME.fonts.mono,
        fontSize: '10px',
        fontStyle: 'bold',
        color: THEME.hex.accentWarning,
      })
      .setOrigin(1, 0);

    this.reloadBarBg = scene.add
      .rectangle(14, 56, this.weaponBarWidth, 4, 0x161c24, 1)
      .setOrigin(0, 0)
      .setVisible(false);

    this.reloadBarFill = scene.add
      .rectangle(14, 56, 0, 4, THEME.colors.hazardYellow, 1)
      .setOrigin(0, 0)
      .setVisible(false);

    const weaponChildren: Phaser.GameObjects.GameObject[] = [
      this.weaponBg,
      weaponAccent,
      this.weaponNameText,
      this.ammoText,
      this.reloadStatusText,
      this.reloadBarBg,
      this.reloadBarFill,
    ];

    WEAPON_ORDER.forEach((id, index) => {
      const cfg = WEAPON_CONFIGS[id];
      const pillWidth = 74;
      const px = 14 + index * (pillWidth + 6);
      const py = 64;

      const bg = scene.add
        .rectangle(px, py, pillWidth, 19, THEME.colors.bgPrimary, 0.92)
        .setOrigin(0, 0)
        .setStrokeStyle(1, THEME.colors.steelBorder, 0.9)
        .setInteractive({ useHandCursor: true });

      const label = scene.add
        .text(px + pillWidth / 2, py + 9.5, `${cfg.slot} ${cfg.shortLabel}`, {
          fontFamily: THEME.fonts.mono,
          fontSize: '10px',
          fontStyle: 'bold',
          color: THEME.hex.textMuted,
        })
        .setOrigin(0.5);

      bg.on('pointerup', () => {
        this.callbacks.onWeaponSelected?.(cfg.slot);
      });

      this.weaponPills.push({ slot: cfg.slot, id, bg, label });
      weaponChildren.push(bg, label);
    });

    this.weaponPanel = scene.add
      .container(18, 0, weaponChildren)
      .setScrollFactor(0)
      .setDepth(90);

    // Top-right Menu button
    const btnBg = scene.add
      .rectangle(0, 0, 96, 36, THEME.colors.bgSecondary, 0.88)
      .setStrokeStyle(1.5, THEME.colors.dangerRed, 0.9)
      .setInteractive({ useHandCursor: true });

    const btnLabel = scene.add
      .text(0, 0, 'MENU', {
        fontFamily: THEME.fonts.mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: THEME.hex.textPrimary,
      })
      .setOrigin(0.5);

    btnBg.on('pointerover', () => {
      btnBg.setFillStyle(THEME.colors.dangerRed, 0.35);
    });
    btnBg.on('pointerout', () => {
      btnBg.setFillStyle(THEME.colors.bgSecondary, 0.88);
    });
    btnBg.on('pointerup', () => {
      callbacks.onMenuRequested();
    });

    this.menuButton = scene.add
      .container(0, 0, [btnBg, btnLabel])
      .setScrollFactor(0)
      .setDepth(90);

    // Top-right Inventory toggle button
    const invBg = scene.add
      .rectangle(0, 0, 74, 36, THEME.colors.bgSecondary, 0.88)
      .setStrokeStyle(1.5, THEME.colors.hazardYellow, 0.85)
      .setInteractive({ useHandCursor: true });

    const invLabel = scene.add
      .text(0, 0, 'INV', {
        fontFamily: THEME.fonts.mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: THEME.hex.accentWarning,
      })
      .setOrigin(0.5);

    invBg.on('pointerover', () => {
      invBg.setFillStyle(THEME.colors.hazardYellow, 0.25);
    });
    invBg.on('pointerout', () => {
      invBg.setFillStyle(THEME.colors.bgSecondary, 0.88);
    });
    invBg.on('pointerup', () => {
      callbacks.onInventoryToggle?.();
    });

    this.invButton = scene.add
      .container(0, 0, [invBg, invLabel])
      .setScrollFactor(0)
      .setDepth(90);

    // Nearby interaction prompt
    this.interactionPromptText = scene.add
      .text(0, 0, '', {
        fontFamily: THEME.fonts.mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: 'rgba(17, 22, 29, 0.9)',
        padding: { x: 12, y: 7 },
      })
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(92)
      .setVisible(false);

    // Pickup notification toast
    this.pickupToastText = scene.add
      .text(0, 0, '', {
        fontFamily: THEME.fonts.mono,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#56d364',
        backgroundColor: 'rgba(9, 12, 16, 0.85)',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(93)
      .setAlpha(0)
      .setVisible(false);

    // Bottom movement & combat hint
    const isTouchDevice = scene.sys.game.device.input.touch;
    const hintLabel = isTouchDevice
      ? 'LEFT DRAG: MOVE  |  RIGHT: FIRE / RELOAD / PICKUP'
      : 'WASD: MOVE | MOUSE/SPACE: SHOOT | R: RELOAD | E: PICKUP | I: INV | 1-3: WEAPONS';

    this.hintText = scene.add
      .text(0, 0, hintLabel, {
        fontFamily: THEME.fonts.mono,
        fontSize: '12px',
        color: THEME.hex.textMuted,
        backgroundColor: 'rgba(9, 12, 16, 0.72)',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(90);

    this.resize(scene.scale.width, scene.scale.height);
  }

  public updateTelemetry(x: number, y: number, speed: number): void {
    this.telemetryText.setText(`POS: ${Math.round(x)}, ${Math.round(y)}  |  SPD: ${speed}`);
  }

  public updateHealth(current: number, max: number): void {
    const safeMax = Math.max(1, max);
    const clamped = Phaser.Math.Clamp(current, 0, safeMax);
    const ratio = clamped / safeMax;
    this.lastHealthRatio = ratio;

    this.healthLabel.setText(`HP: ${Math.ceil(clamped)} / ${safeMax}`);
    this.applyHealthBarFill(ratio);
  }

  public updateHostilesAndCoins(activeCount: number, maxCount: number, coins: number): void {
    this.hostilesText.setText(`HOSTILES: ${activeCount} / ${maxCount}  |  COINS: ${coins}`);
  }

  public setInteractionPrompt(promptText: string | null): void {
    if (!promptText) {
      this.interactionPromptText.setVisible(false);
      return;
    }

    this.interactionPromptText.setText(promptText).setVisible(true);
  }

  public showPickupNotification(message: string, hexColor: string): void {
    this.scene.tweens.killTweensOf(this.pickupToastText);
    const startY = this.scene.scale.height * 0.34;
    this.pickupToastText
      .setPosition(this.scene.scale.width / 2, startY)
      .setText(message)
      .setColor(hexColor)
      .setAlpha(1)
      .setVisible(true);

    this.scene.tweens.add({
      targets: this.pickupToastText,
      y: startY - 26,
      alpha: 0,
      duration: 1250,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.pickupToastText.setVisible(false);
      },
    });
  }

  public updateWeaponState(config: WeaponConfig, state: WeaponRuntimeState): void {
    this.weaponNameText.setText(config.name);
    this.ammoText.setText(`${state.ammoInMag} / ${state.reserveAmmo}`);

    if (state.isReloading) {
      this.ammoText.setColor(THEME.hex.accentWarning);
      this.reloadStatusText.setText('RELOADING...');
      this.reloadBarBg.setVisible(true);
      this.reloadBarFill
        .setVisible(true)
        .setSize(this.weaponBarWidth * state.reloadProgress, 4);
    } else {
      this.reloadBarBg.setVisible(false);
      this.reloadBarFill.setVisible(false);

      if (state.ammoInMag === 0) {
        this.ammoText.setColor(THEME.hex.accentDanger);
        this.reloadStatusText.setText(state.reserveAmmo > 0 ? 'PRESS R' : 'NO AMMO');
      } else if (state.ammoInMag <= Math.ceil(config.magazineCapacity * 0.25)) {
        this.ammoText.setColor(THEME.hex.accentWarning);
        this.reloadStatusText.setText('LOW MAG');
      } else {
        this.ammoText.setColor(THEME.hex.textPrimary);
        this.reloadStatusText.setText('');
      }
    }

    for (const pill of this.weaponPills) {
      const selected = pill.id === config.id;
      pill.bg.setFillStyle(
        selected ? THEME.colors.hazardYellow : THEME.colors.bgPrimary,
        selected ? 0.25 : 0.9,
      );
      pill.bg.setStrokeStyle(
        1,
        selected ? THEME.colors.hazardYellow : THEME.colors.steelBorder,
        0.95,
      );
      pill.label.setColor(selected ? THEME.hex.accentWarning : THEME.hex.textMuted);
    }
  }

  public flashDamage(): void {
    this.scene.tweens.killTweensOf(this.damageVignette);
    this.damageVignette.setAlpha(0.32);
    this.scene.tweens.add({
      targets: this.damageVignette,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
    });
  }

  public setMultiplayerStatus(
    roomCode: string,
    squadCount: number,
    latencyMs: number | null,
  ): void {
    const pingText = latencyMs !== null ? ` • ${latencyMs}ms` : '';
    this.sectorText
      .setFontSize('11px')
      .setText(`CO-OP [${roomCode}] • SQD ${squadCount}/4${pingText}`);
  }

  public showConnectionLost(reason: string): void {
    if (this.disconnectOverlay) {
      return;
    }

    const width = this.scene.scale.width;
    const height = this.scene.scale.height;

    const backdrop = this.scene.add
      .rectangle(0, 0, width, height, 0x06080b, 0.78)
      .setOrigin(0.5)
      .setInteractive();

    const panel = this.scene.add
      .rectangle(0, 0, 350, 200, THEME.colors.bgSecondary, 0.96)
      .setStrokeStyle(2, THEME.colors.hazardYellow, 0.95);

    const title = this.scene.add
      .text(0, -56, 'CONNECTION LOST', {
        fontFamily: THEME.fonts.display,
        fontSize: '24px',
        fontStyle: 'bold',
        color: THEME.hex.accentWarning,
      })
      .setOrigin(0.5);

    const sub = this.scene.add
      .text(0, -14, reason || 'Disconnected from multiplayer room.', {
        fontFamily: THEME.fonts.mono,
        fontSize: '12px',
        color: THEME.hex.textMuted,
        align: 'center',
        wordWrap: { width: 300 },
      })
      .setOrigin(0.5);

    const menuBtn = this.createModalButton(0, 50, 'MENU', THEME.colors.dangerRed, () => {
      this.callbacks.onMenuRequested();
    });

    this.disconnectOverlay = this.scene.add
      .container(width / 2, height / 2, [backdrop, panel, title, sub, menuBtn])
      .setScrollFactor(0)
      .setDepth(125);
  }

  public showSurvivorDown(): void {
    if (this.downOverlay) {
      return;
    }

    const width = this.scene.scale.width;
    const height = this.scene.scale.height;

    const backdrop = this.scene.add
      .rectangle(0, 0, width, height, 0x06080b, 0.72)
      .setOrigin(0.5)
      .setInteractive();

    const panel = this.scene.add
      .rectangle(0, 0, 320, 190, THEME.colors.bgSecondary, 0.96)
      .setStrokeStyle(2, THEME.colors.dangerRedBright, 0.95);

    const title = this.scene.add
      .text(0, -52, 'SURVIVOR DOWN', {
        fontFamily: THEME.fonts.display,
        fontSize: '26px',
        fontStyle: 'bold',
        color: THEME.hex.accentDanger,
      })
      .setOrigin(0.5);

    const sub = this.scene.add
      .text(0, -18, 'Overrun by infected in Sector 04', {
        fontFamily: THEME.fonts.mono,
        fontSize: '12px',
        color: THEME.hex.textMuted,
      })
      .setOrigin(0.5);

    const retryBtn = this.createModalButton(-72, 42, 'RETRY', THEME.colors.dangerRed, () => {
      this.callbacks.onRetryRequested?.();
    });

    const menuBtn = this.createModalButton(72, 42, 'MENU', THEME.colors.steelBorder, () => {
      this.callbacks.onMenuRequested();
    });

    this.downOverlay = this.scene.add
      .container(width / 2, height / 2, [backdrop, panel, title, sub, retryBtn, menuBtn])
      .setScrollFactor(0)
      .setDepth(120);
  }

  public resize(width: number, height: number): void {
    const compact = width < 520;
    const margin = compact ? 12 : 18;
    const panelWidth = compact ? Math.min(224, width - margin * 2) : 264;

    this.damageVignette.setSize(width, height);

    this.statusPanel.setPosition(margin, margin);
    this.statusBg.setSize(panelWidth, 112);
    this.currentBarMaxWidth = panelWidth - 28;
    this.healthBarBg.setSize(this.currentBarMaxWidth, 12);
    this.applyHealthBarFill(this.lastHealthRatio);
    this.telemetryText.setFontSize(compact ? 9 : 10);

    this.menuButton.setPosition(width - margin - 48, margin + 18);
    this.invButton.setPosition(width - margin - 138, margin + 18);

    // Prevent weapon HUD from overlapping statusPanel, top-right buttons, or mobile controls
    if (width < 680) {
      const wScale = compact ? 0.78 : 0.88;
      this.weaponPanel.setScale(wScale);
      if (width >= 500) {
        this.weaponPanel.setPosition(width - margin - 264 * wScale, margin + 46);
      } else {
        this.weaponPanel.setPosition(margin, margin + 120);
      }
    } else {
      this.weaponPanel.setScale(1);
      this.weaponPanel.setPosition(margin, height - margin - 90);
    }

    this.interactionPromptText.setPosition(
      width / 2,
      width < 680 ? height - 118 : height - margin - 38,
    );
    this.interactionPromptText.setFontSize(compact ? 11 : 13);

    this.hintText.setPosition(width / 2, height - margin);
    this.hintText.setFontSize(11);
    this.hintText.setVisible(width >= 820);

    if (this.downOverlay) {
      this.downOverlay.setPosition(width / 2, height / 2);
      const backdrop = this.downOverlay.list[0] as Phaser.GameObjects.Rectangle | undefined;
      backdrop?.setSize(width, height);
    }

    if (this.disconnectOverlay) {
      this.disconnectOverlay.setPosition(width / 2, height / 2);
      const backdrop = this.disconnectOverlay.list[0] as Phaser.GameObjects.Rectangle | undefined;
      backdrop?.setSize(width, height);
    }
  }

  private applyHealthBarFill(ratio: number): void {
    const innerMax = Math.max(0, this.currentBarMaxWidth - 2);
    this.healthBarFill.setSize(innerMax * ratio, 10);

    if (ratio <= 0.3) {
      this.healthBarFill.setFillStyle(THEME.colors.healthLow, 1);
    } else if (ratio <= 0.6) {
      this.healthBarFill.setFillStyle(THEME.colors.healthWarn, 1);
    } else {
      this.healthBarFill.setFillStyle(THEME.colors.healthGood, 1);
    }
  }

  private createModalButton(
    x: number,
    y: number,
    label: string,
    borderColor: number,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const bg = this.scene.add
      .rectangle(0, 0, 118, 40, THEME.colors.bgPrimary, 0.95)
      .setStrokeStyle(1.5, borderColor, 1)
      .setInteractive({ useHandCursor: true });

    const text = this.scene.add
      .text(0, 0, label, {
        fontFamily: THEME.fonts.mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: THEME.hex.textPrimary,
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(borderColor, 0.35));
    bg.on('pointerout', () => bg.setFillStyle(THEME.colors.bgPrimary, 0.95));
    bg.on('pointerup', onClick);

    return this.scene.add.container(x, y, [bg, text]);
  }
}
