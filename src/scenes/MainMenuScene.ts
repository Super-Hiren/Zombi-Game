import Phaser from 'phaser';
import { GAME_SETTINGS } from '@/config/gameConfig';
import { THEME } from '@/config/theme';
import { SCENE_KEYS, TEXTURE_KEYS } from '@/types/game.types';

/**
 * MainMenuScene presents the game title, survival atmosphere backdrop,
 * and responsive entry point into GameScene.
 */
export class MainMenuScene extends Phaser.Scene {
  private backdropTile!: Phaser.GameObjects.TileSprite;
  private vignetteOverlay!: Phaser.GameObjects.Rectangle;
  private badgeText!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private playButton!: Phaser.GameObjects.Container;
  private playBg!: Phaser.GameObjects.Rectangle;
  private playLabel!: Phaser.GameObjects.Text;
  private controlsText!: Phaser.GameObjects.Text;
  private versionText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: SCENE_KEYS.MAIN_MENU });
  }

  public create(): void {
    this.cameras.main.setBackgroundColor(THEME.colors.bgPrimary);

    // Subtle dark asphalt backdrop scrolling slowly for atmosphere
    this.backdropTile = this.add
      .tileSprite(0, 0, this.scale.width, this.scale.height, TEXTURE_KEYS.GROUND_ASPHALT)
      .setOrigin(0, 0)
      .setAlpha(0.35);

    this.vignetteOverlay = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, THEME.colors.bgPrimary, 0.62)
      .setOrigin(0, 0);

    this.badgeText = this.add
      .text(0, 0, 'QUARANTINE ZONE // TOP-DOWN SURVIVAL', {
        fontFamily: THEME.fonts.mono,
        fontSize: '12px',
        color: THEME.hex.accentWarning,
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.titleText = this.add
      .text(0, 0, GAME_SETTINGS.title, {
        fontFamily: THEME.fonts.display,
        fontSize: '42px',
        fontStyle: 'bold',
        color: THEME.hex.textPrimary,
        align: 'center',
      })
      .setOrigin(0.5);

    this.subtitleText = this.add
      .text(0, 0, GAME_SETTINGS.subtitle, {
        fontFamily: THEME.fonts.mono,
        fontSize: '14px',
        color: THEME.hex.textMuted,
        align: 'center',
      })
      .setOrigin(0.5);

    this.playBg = this.add
      .rectangle(0, 0, 260, 54, THEME.colors.dangerRed, 0.92)
      .setStrokeStyle(2, THEME.colors.dangerRedBright)
      .setInteractive({ useHandCursor: true });

    this.playLabel = this.add
      .text(0, 0, 'ENTER DEADZONE', {
        fontFamily: THEME.fonts.mono,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.playButton = this.add.container(0, 0, [this.playBg, this.playLabel]);

    this.playBg.on('pointerover', () => {
      this.playBg.setFillStyle(THEME.colors.dangerRedBright, 1);
      this.playButton.setScale(1.03);
    });
    this.playBg.on('pointerout', () => {
      this.playBg.setFillStyle(THEME.colors.dangerRed, 0.92);
      this.playButton.setScale(1);
    });
    this.playBg.on('pointerup', () => {
      this.startGame();
    });

    this.controlsText = this.add
      .text(
        0,
        0,
        'DESKTOP: WASD / ARROW KEYS TO MOVE\nMOBILE: TOUCH & DRAG VIRTUAL JOYSTICK',
        {
          fontFamily: THEME.fonts.mono,
          fontSize: '12px',
          color: THEME.hex.textMuted,
          align: 'center',
          lineSpacing: 6,
        },
      )
      .setOrigin(0.5);

    this.versionText = this.add
      .text(0, 0, `${GAME_SETTINGS.version}  |  SOLO PROTOTYPE`, {
        fontFamily: THEME.fonts.mono,
        fontSize: '11px',
        color: '#6e7681',
      })
      .setOrigin(0.5);

    // Allow Enter / Space to launch directly on desktop
    this.input.keyboard?.on('keydown-ENTER', this.startGame, this);
    this.input.keyboard?.on('keydown-SPACE', this.startGame, this);

    this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.input.keyboard?.off('keydown-ENTER', this.startGame, this);
      this.input.keyboard?.off('keydown-SPACE', this.startGame, this);
    });
  }

  public override update(_time: number, delta: number): void {
    this.backdropTile.tilePositionX += delta * 0.012;
    this.backdropTile.tilePositionY += delta * 0.008;
  }

  private startGame(): void {
    this.scene.start(SCENE_KEYS.GAME);
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(width: number, height: number): void {
    const cx = width / 2;
    const cy = height / 2;
    const compact = width < 600;

    this.backdropTile.setSize(width, height);
    this.vignetteOverlay.setSize(width, height);

    this.badgeText.setPosition(cx, cy - (compact ? 112 : 126)).setFontSize(compact ? 10 : 12);

    this.titleText
      .setPosition(cx, cy - (compact ? 72 : 80))
      .setFontSize(compact ? 24 : 42)
      .setWordWrapWidth(width - 40);

    this.subtitleText
      .setPosition(cx, cy - (compact ? 24 : 26))
      .setFontSize(compact ? 11 : 14)
      .setWordWrapWidth(width - 40);

    this.playButton.setPosition(cx, cy + (compact ? 34 : 44));
    this.playBg.setSize(compact ? 220 : 260, compact ? 48 : 54);
    this.playLabel.setFontSize(compact ? 14 : 16);

    this.controlsText
      .setPosition(cx, cy + (compact ? 106 : 122))
      .setFontSize(compact ? 10 : 12);

    this.versionText.setPosition(cx, height - 22);
  }
}
