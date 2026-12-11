import Phaser from 'phaser';
import { generateProceduralTextures } from '@/assets/TextureGenerator';
import { THEME } from '@/config/theme';
import { SCENE_KEYS } from '@/types/game.types';

/**
 * BootScene initializes procedural placeholder textures and displays
 * a minimal loading indicator before transitioning to MainMenuScene.
 */
export class BootScene extends Phaser.Scene {
  private titleText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private barBg!: Phaser.GameObjects.Rectangle;
  private barFill!: Phaser.GameObjects.Rectangle;

  constructor() {
    super({ key: SCENE_KEYS.BOOT });
  }

  public create(): void {
    this.cameras.main.setBackgroundColor(THEME.colors.bgPrimary);

    this.titleText = this.add
      .text(0, 0, 'DEADZONE: LAST SURVIVORS', {
        fontFamily: THEME.fonts.display,
        fontSize: '26px',
        fontStyle: 'bold',
        color: THEME.hex.textPrimary,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.barBg = this.add
      .rectangle(0, 0, 280, 10, THEME.colors.bgSecondary)
      .setStrokeStyle(1, THEME.colors.steelBorder);

    this.barFill = this.add
      .rectangle(0, 0, 0, 6, THEME.colors.dangerRedBright)
      .setOrigin(0, 0.5);

    this.statusText = this.add
      .text(0, 0, 'GENERATING SECTOR ASSETS...', {
        fontFamily: THEME.fonts.mono,
        fontSize: '12px',
        color: THEME.hex.textMuted,
      })
      .setOrigin(0.5);

    this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
    });

    // Generate procedural placeholder textures for Task 1 foundation.
    generateProceduralTextures(this);

    this.tweens.add({
      targets: this.barFill,
      width: 274,
      duration: 280,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.statusText.setText('READY');
        this.scene.start(SCENE_KEYS.MAIN_MENU);
      },
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(width: number, height: number): void {
    const cx = width / 2;
    const cy = height / 2;
    const compact = width < 520;

    this.titleText.setPosition(cx, cy - 36).setFontSize(compact ? 18 : 26);
    this.barBg.setPosition(cx, cy + 8).setSize(compact ? 220 : 280, 10);
    this.barFill.setPosition(cx - (compact ? 107 : 137), cy + 8);
    this.statusText.setPosition(cx, cy + 32);
  }
}
