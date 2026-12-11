import Phaser from 'phaser';
import { THEME } from '@/config/theme';

export interface HudCallbacks {
  onMenuRequested: () => void;
  onRetryRequested?: () => void;
}

/**
 * Responsive screen-space HUD overlay displaying sector metadata,
 * player health bar, damage feedback, hostile count, and controls.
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

  private readonly damageVignette: Phaser.GameObjects.Rectangle;
  private readonly menuButton: Phaser.GameObjects.Container;
  private readonly hintText: Phaser.GameObjects.Text;
  private downOverlay?: Phaser.GameObjects.Container;

  private currentBarMaxWidth = 224;
  private lastHealthRatio = 1;

  constructor(scene: Phaser.Scene, callbacks: HudCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;

    // Screen-edge red flash for player damage feedback
    this.damageVignette = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, THEME.colors.dangerRed, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(85);

    // Top-left status panel
    this.statusBg = scene.add
      .rectangle(0, 0, 260, 108, THEME.colors.bgSecondary, 0.84)
      .setOrigin(0, 0)
      .setStrokeStyle(1, THEME.colors.steelBorder, 0.9);

    this.sectorText = scene.add.text(12, 10, 'SECTOR 04 // RECON', {
      fontFamily: THEME.fonts.mono,
      fontSize: '12px',
      fontStyle: 'bold',
      color: THEME.hex.accentWarning,
    });

    this.healthLabel = scene.add.text(12, 30, 'HP: 100 / 100', {
      fontFamily: THEME.fonts.mono,
      fontSize: '12px',
      fontStyle: 'bold',
      color: THEME.hex.textPrimary,
    });

    this.healthBarBg = scene.add
      .rectangle(12, 48, this.currentBarMaxWidth, 10, 0x1b222c, 1)
      .setOrigin(0, 0)
      .setStrokeStyle(1, THEME.colors.steelBorder, 0.9);

    this.healthBarFill = scene.add
      .rectangle(13, 49, this.currentBarMaxWidth - 2, 8, THEME.colors.healthGood, 1)
      .setOrigin(0, 0);

    this.hostilesText = scene.add.text(12, 66, 'HOSTILES: 0 / 20', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      color: THEME.hex.accentDanger,
    });

    this.telemetryText = scene.add.text(12, 84, 'POS: 0, 0  |  SPD: 0', {
      fontFamily: THEME.fonts.mono,
      fontSize: '11px',
      color: THEME.hex.textMuted,
    });

    this.statusPanel = scene.add
      .container(16, 16, [
        this.statusBg,
        this.sectorText,
        this.healthLabel,
        this.healthBarBg,
        this.healthBarFill,
        this.hostilesText,
        this.telemetryText,
      ])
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

    // Bottom movement hint
    const isTouchDevice = scene.sys.game.device.input.touch;
    const hintLabel = isTouchDevice
      ? 'MOVE: WASD / ARROWS  |  TOUCH & DRAG JOYSTICK'
      : 'MOVE: W A S D  OR  ARROW KEYS';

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

  public updateHostiles(activeCount: number, maxCount: number): void {
    this.hostilesText.setText(`HOSTILES: ${activeCount} / ${maxCount}`);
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
    const margin = compact ? 10 : 16;
    const panelWidth = compact ? 222 : 260;

    this.damageVignette.setSize(width, height);

    this.statusPanel.setPosition(margin, margin);
    this.statusBg.setSize(panelWidth, 108);
    this.currentBarMaxWidth = panelWidth - 24;
    this.healthBarBg.setSize(this.currentBarMaxWidth, 10);
    this.applyHealthBarFill(this.lastHealthRatio);
    this.telemetryText.setFontSize(compact ? 10 : 11);

    this.menuButton.setPosition(width - margin - 48, margin + 18);
    this.hintText.setPosition(width / 2, height - margin);
    this.hintText.setFontSize(compact ? 10 : 12);

    if (this.downOverlay) {
      this.downOverlay.setPosition(width / 2, height / 2);
      const backdrop = this.downOverlay.list[0] as Phaser.GameObjects.Rectangle | undefined;
      backdrop?.setSize(width, height);
    }
  }

  private applyHealthBarFill(ratio: number): void {
    const innerMax = Math.max(0, this.currentBarMaxWidth - 2);
    this.healthBarFill.setSize(innerMax * ratio, 8);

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
