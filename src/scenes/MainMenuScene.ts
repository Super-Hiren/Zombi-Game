import Phaser from 'phaser';
import { GAME_SETTINGS } from '@/config/gameConfig';
import { THEME } from '@/config/theme';
import { getMultiplayerClient, type MultiplayerClient } from '@/network/MultiplayerClient';
import { SCENE_KEYS, TEXTURE_KEYS } from '@/types/game.types';
import { MultiplayerLobbyModal } from '@/ui/MultiplayerLobbyModal';

/**
 * MainMenuScene presents the game title, solo entry point, and the
 * online Co-op Lobby modal (Create / Join by Code via Colyseus).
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

  private coopButton!: Phaser.GameObjects.Container;
  private coopBg!: Phaser.GameObjects.Rectangle;
  private coopLabel!: Phaser.GameObjects.Text;

  private controlsText!: Phaser.GameObjects.Text;
  private versionText!: Phaser.GameObjects.Text;

  private multiplayerClient?: MultiplayerClient;
  private lobbyModal?: MultiplayerLobbyModal;
  private menuUnsubscribers: Array<() => void> = [];
  private transitioningToGame = false;

  constructor() {
    super({ key: SCENE_KEYS.MAIN_MENU });
  }

  public create(): void {
    this.transitioningToGame = false;
    this.menuUnsubscribers = [];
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

    // Solo Play Button (single-player mode remains completely independent)
    this.playBg = this.add
      .rectangle(0, 0, 276, 52, THEME.colors.dangerRed, 0.92)
      .setStrokeStyle(2, THEME.colors.dangerRedBright)
      .setInteractive({ useHandCursor: true });

    this.playLabel = this.add
      .text(0, 0, 'ENTER DEADZONE (SOLO)', {
        fontFamily: THEME.fonts.mono,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
        letterSpacing: 1.5,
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
      this.startSoloGame();
    });

    // Online Co-op Lobby Button (Colyseus foundation)
    this.coopBg = this.add
      .rectangle(0, 0, 276, 44, THEME.colors.bgSecondary, 0.94)
      .setStrokeStyle(1.5, THEME.colors.hazardYellow, 0.9)
      .setInteractive({ useHandCursor: true });

    this.coopLabel = this.add
      .text(0, 0, 'CO-OP LOBBY (ONLINE)', {
        fontFamily: THEME.fonts.mono,
        fontSize: '14px',
        fontStyle: 'bold',
        color: THEME.hex.accentWarning,
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);

    this.coopButton = this.add.container(0, 0, [this.coopBg, this.coopLabel]);

    this.coopBg.on('pointerover', () => {
      this.coopBg.setFillStyle(THEME.colors.hazardYellow, 0.22);
      this.coopButton.setScale(1.03);
    });
    this.coopBg.on('pointerout', () => {
      this.coopBg.setFillStyle(THEME.colors.bgSecondary, 0.94);
      this.coopButton.setScale(1);
    });
    this.coopBg.on('pointerup', () => {
      this.openCoopLobby();
    });

    this.controlsText = this.add
      .text(
        0,
        0,
        'DESKTOP: WASD MOVE  |  MOUSE/SPACE SHOOT  |  R RELOAD  |  E PICKUP  |  I INV  |  1-3 WEAPONS\nMOBILE: LEFT JOYSTICK  |  RIGHT FIRE, RELOAD, PICKUP & WEAPON BUTTONS',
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
      .text(0, 0, `${GAME_SETTINGS.version}  |  SOLO + CO-OP LOBBY FOUNDATION`, {
        fontFamily: THEME.fonts.mono,
        fontSize: '11px',
        color: '#6e7681',
      })
      .setOrigin(0.5);

    this.multiplayerClient = getMultiplayerClient();
    this.lobbyModal = new MultiplayerLobbyModal(this.multiplayerClient, {
      onVisibilityChanged: (open) => {
        if (this.input.keyboard) {
          this.input.keyboard.enabled = !open;
        }
      },
      onEnterMatchRequested: () => {
        this.enterMultiplayerMatch();
      },
    });

    this.menuUnsubscribers.push(
      this.multiplayerClient.subscribe((state) => {
        if (state.status === 'connected' && state.roomCode) {
          this.coopLabel.setText(
            state.roomStatus === 'playing'
              ? `REJOIN MATCH (${state.roomCode})`
              : `CO-OP LOBBY (${state.roomCode})`,
          );
        } else {
          this.coopLabel.setText('CO-OP LOBBY (ONLINE)');
        }
      }),
      this.multiplayerClient.subscribeMatchEvents((event) => {
        if (event.type === 'match_started' && !this.lobbyModal?.getIsOpen()) {
          this.enterMultiplayerMatch();
        }
      }),
    );

    // Allow Enter / Space to launch solo directly on desktop when modal is closed
    this.input.keyboard?.on('keydown-ENTER', this.handleSoloShortcut, this);
    this.input.keyboard?.on('keydown-SPACE', this.handleSoloShortcut, this);

    this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.input.keyboard?.off('keydown-ENTER', this.handleSoloShortcut, this);
      this.input.keyboard?.off('keydown-SPACE', this.handleSoloShortcut, this);
      if (this.input.keyboard) {
        this.input.keyboard.enabled = true;
      }
      for (const unsub of this.menuUnsubscribers) {
        unsub();
      }
      this.menuUnsubscribers = [];
      this.lobbyModal?.destroy();
    });
  }

  public override update(_time: number, delta: number): void {
    this.backdropTile.tilePositionX += delta * 0.012;
    this.backdropTile.tilePositionY += delta * 0.008;
  }

  private handleSoloShortcut(): void {
    if (this.lobbyModal?.getIsOpen()) {
      return;
    }
    this.startSoloGame();
  }

  private startSoloGame(): void {
    if (this.transitioningToGame) {
      return;
    }
    this.transitioningToGame = true;
    this.lobbyModal?.close();
    void this.multiplayerClient?.leaveRoom();
    this.scene.start(SCENE_KEYS.GAME, { mode: 'solo' });
  }

  private enterMultiplayerMatch(): void {
    if (this.transitioningToGame || !this.multiplayerClient?.isConnected()) {
      return;
    }
    this.transitioningToGame = true;
    this.lobbyModal?.close();
    this.scene.start(SCENE_KEYS.GAME, { mode: 'multiplayer' });
  }

  private openCoopLobby(): void {
    this.lobbyModal?.open();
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

    this.badgeText.setPosition(cx, cy - (compact ? 128 : 146)).setFontSize(compact ? 10 : 12);

    this.titleText
      .setPosition(cx, cy - (compact ? 92 : 100))
      .setFontSize(compact ? 24 : 42)
      .setWordWrapWidth(width - 40);

    this.subtitleText
      .setPosition(cx, cy - (compact ? 42 : 44))
      .setFontSize(compact ? 11 : 14)
      .setWordWrapWidth(width - 40);

    this.playButton.setPosition(cx, cy + (compact ? 10 : 20));
    this.playBg.setSize(compact ? 240 : 276, compact ? 46 : 52);
    this.playLabel.setFontSize(compact ? 13 : 15);

    this.coopButton.setPosition(cx, cy + (compact ? 66 : 78));
    this.coopBg.setSize(compact ? 240 : 276, compact ? 40 : 44);
    this.coopLabel.setFontSize(compact ? 12 : 14);

    this.controlsText
      .setPosition(cx, cy + (compact ? 132 : 148))
      .setFontSize(compact ? 10 : 12)
      .setWordWrapWidth(width - 32);

    this.versionText.setPosition(cx, height - 22);
  }
}
