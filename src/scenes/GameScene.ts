import Phaser from 'phaser';
import { computeResponsiveZoom, GAME_SETTINGS } from '@/config/gameConfig';
import { THEME } from '@/config/theme';
import { Player } from '@/entities/Player';
import { InputSystem } from '@/systems/InputSystem';
import { WorldMapSystem } from '@/systems/WorldMapSystem';
import { ZombieAISystem } from '@/systems/ZombieAISystem';
import { ZombieSpawnSystem } from '@/systems/ZombieSpawnSystem';
import { SCENE_KEYS } from '@/types/game.types';
import { HudOverlay } from '@/ui/HudOverlay';
import { VirtualJoystick } from '@/ui/VirtualJoystick';

/**
 * Primary playable top-down game scene.
 * Coordinates world bounds, player movement, modular zombie spawning/AI,
 * health feedback, collision separation, and responsive camera/HUD.
 */
export class GameScene extends Phaser.Scene {
  private worldMap!: WorldMapSystem;
  private player!: Player;
  private inputSystem!: InputSystem;
  private joystick!: VirtualJoystick;
  private hud!: HudOverlay;
  private zombieSpawnSystem!: ZombieSpawnSystem;
  private zombieAISystem!: ZombieAISystem;

  constructor() {
    super({ key: SCENE_KEYS.GAME });
  }

  public create(): void {
    const {
      world,
      player: playerCfg,
      zombies: zombieCfg,
      zombieSpawn: spawnCfg,
      camera: camCfg,
    } = GAME_SETTINGS;
    this.cameras.main.setBackgroundColor(THEME.colors.bgPrimary);

    // Constrain physics inside the visible perimeter wall
    const margin = world.perimeterThickness;
    this.physics.world.setBounds(
      margin,
      margin,
      world.width - margin * 2,
      world.height - margin * 2,
    );

    this.worldMap = new WorldMapSystem(this, world);

    // Responsive HUD
    this.hud = new HudOverlay(this, {
      onMenuRequested: () => this.returnToMenu(),
      onRetryRequested: () => this.scene.restart(),
    });

    // Spawn survivor in the center of Sector 04 crossroad
    this.player = new Player(this, world.width / 2, world.height / 2, playerCfg, {
      onDamaged: (_dmg, state) => {
        this.hud.updateHealth(state.current, state.max);
        this.hud.flashDamage();
        this.cameras.main.shake(110, 0.0045);
      },
      onDeath: () => {
        this.hud.updateHealth(0, playerCfg.maxHp);
        this.hud.showSurvivorDown();
      },
    });
    this.physics.add.collider(this.player, this.worldMap.staticProps);

    // Modular zombie spawning & AI systems
    this.zombieSpawnSystem = new ZombieSpawnSystem(
      this,
      world,
      zombieCfg,
      spawnCfg,
      this.worldMap.staticProps,
    );
    this.zombieAISystem = new ZombieAISystem();
    this.zombieSpawnSystem.spawnInitialWave({ x: this.player.x, y: this.player.y });

    // Prevent unnatural overlap between player, zombies, and static world obstacles
    this.physics.add.collider(this.player, this.zombieSpawnSystem.group);
    this.physics.add.collider(this.zombieSpawnSystem.group, this.zombieSpawnSystem.group);
    this.physics.add.collider(this.zombieSpawnSystem.group, this.worldMap.staticProps);

    // Input & mobile controls
    this.joystick = new VirtualJoystick(this);
    this.inputSystem = new InputSystem(this, this.joystick);

    // Initial HUD state
    this.hud.updateHealth(this.player.health.current, this.player.health.max);
    this.hud.updateHostiles(
      this.zombieSpawnSystem.getActiveCount(),
      this.zombieSpawnSystem.getMaxCount(),
    );

    // Top-down camera following the survivor with smooth lerp
    const cam = this.cameras.main;
    cam.setBounds(0, 0, world.width, world.height);
    cam.startFollow(this.player, true, camCfg.followLerpX, camCfg.followLerpY);
    cam.setZoom(computeResponsiveZoom(this.scale.width, this.scale.height));

    this.input.keyboard?.on('keydown-ESC', this.returnToMenu, this);
    this.scale.on('resize', this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.input.keyboard?.off('keydown-ESC', this.returnToMenu, this);
      this.zombieSpawnSystem.destroy();
    });
  }

  public override update(time: number, delta: number): void {
    const movementInput = this.inputSystem.getMovementInput();
    this.player.applyMovement(movementInput, delta);

    this.zombieSpawnSystem.update(
      delta,
      { x: this.player.x, y: this.player.y },
      this.player.isAlive,
    );
    this.zombieAISystem.update(
      time,
      delta,
      this.player,
      this.zombieSpawnSystem.getActiveZombies(),
    );

    this.hud.updateTelemetry(this.player.x, this.player.y, this.player.getCurrentSpeed());
    this.hud.updateHostiles(
      this.zombieSpawnSystem.getActiveCount(),
      this.zombieSpawnSystem.getMaxCount(),
    );
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setZoom(computeResponsiveZoom(gameSize.width, gameSize.height));
    this.hud.resize(gameSize.width, gameSize.height);
  }

  private returnToMenu(): void {
    this.scene.start(SCENE_KEYS.MAIN_MENU);
  }
}
