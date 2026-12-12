import Phaser from 'phaser';
import { computeResponsiveZoom, GAME_SETTINGS } from '@/config/gameConfig';
import { THEME } from '@/config/theme';
import { Player } from '@/entities/Player';
import { CombatEffectsSystem } from '@/systems/CombatEffectsSystem';
import { InputSystem } from '@/systems/InputSystem';
import { InventorySystem } from '@/systems/InventorySystem';
import { LootSystem } from '@/systems/LootSystem';
import { ProjectileSystem } from '@/systems/ProjectileSystem';
import { WeaponSystem } from '@/systems/WeaponSystem';
import { WorldMapSystem } from '@/systems/WorldMapSystem';
import { ZombieAISystem } from '@/systems/ZombieAISystem';
import { ZombieSpawnSystem } from '@/systems/ZombieSpawnSystem';
import { SCENE_KEYS, type WeaponSlotIndex } from '@/types/game.types';
import { HudOverlay } from '@/ui/HudOverlay';
import { InventoryPanel } from '@/ui/InventoryPanel';
import { MobileCombatControls } from '@/ui/MobileCombatControls';
import { VirtualJoystick } from '@/ui/VirtualJoystick';

/**
 * Primary playable top-down game scene.
 * Coordinates world bounds, player movement & aiming, modular weapon/projectile
 * combat, zombie spawning/AI, loot/inventory systems, and responsive HUD.
 */
export class GameScene extends Phaser.Scene {
  private worldMap!: WorldMapSystem;
  private player!: Player;
  private inputSystem!: InputSystem;
  private joystick!: VirtualJoystick;
  private mobileCombat!: MobileCombatControls;
  private hud!: HudOverlay;
  private inventoryPanel!: InventoryPanel;
  private zombieSpawnSystem!: ZombieSpawnSystem;
  private zombieAISystem!: ZombieAISystem;
  private weaponSystem!: WeaponSystem;
  private projectileSystem!: ProjectileSystem;
  private combatEffects!: CombatEffectsSystem;
  private inventorySystem!: InventorySystem;
  private lootSystem!: LootSystem;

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
    this.combatEffects = new CombatEffectsSystem(this);
    this.weaponSystem = new WeaponSystem();
    this.inventorySystem = new InventorySystem();
    this.lootSystem = new LootSystem(this, world);
    this.lootSystem.spawnStaticContainers();
    this.lootSystem.syncInventoryAmmo(this.weaponSystem, this.inventorySystem);

    // Responsive HUD & Inventory Panel
    this.inventoryPanel = new InventoryPanel(this, {
      onUseMedkit: () => this.handleUseMedkit(),
      onCloseRequested: () => this.inventoryPanel.setOpen(false),
    });

    this.hud = new HudOverlay(this, {
      onMenuRequested: () => this.returnToMenu(),
      onRetryRequested: () => this.scene.restart(),
      onWeaponSelected: (slot) => this.handleWeaponSelect(slot),
      onInventoryToggle: () => this.inventoryPanel.toggle(),
    });

    // Spawn survivor in the center of Sector 04 crossroad
    this.player = new Player(this, world.width / 2, world.height / 2, playerCfg, {
      onDamaged: (_dmg, state) => {
        this.hud.updateHealth(state.current, state.max);
        this.hud.flashDamage();
        this.cameras.main.shake(110, 0.0045);
      },
      onHealed: (_healed, state) => {
        this.hud.updateHealth(state.current, state.max);
      },
      onDeath: () => {
        this.hud.updateHealth(0, playerCfg.maxHp);
        this.hud.setInteractionPrompt(null);
        this.hud.showSurvivorDown();
        this.mobileCombat.setPickupAvailable(false);
        this.mobileCombat.setEnabled(false);
      },
    });
    this.player.setWeaponVisual(this.weaponSystem.getActiveConfig().textureKey);
    this.physics.add.collider(this.player, this.worldMap.staticProps);
    this.physics.add.collider(this.player, this.lootSystem.containersGroup);

    // Modular zombie spawning & AI systems
    this.zombieSpawnSystem = new ZombieSpawnSystem(
      this,
      world,
      zombieCfg,
      spawnCfg,
      this.worldMap.staticProps,
      (deadZombie) => {
        this.combatEffects.playZombieDeath(deadZombie.x, deadZombie.y);
        this.lootSystem.rollAndSpawnZombieDrop(deadZombie.x, deadZombie.y);
      },
      [this.lootSystem.containersGroup],
    );
    this.zombieAISystem = new ZombieAISystem();
    this.zombieSpawnSystem.spawnInitialWave({ x: this.player.x, y: this.player.y });

    // Modular projectile system
    this.projectileSystem = new ProjectileSystem(this, {
      onZombieHit: (x, y) => this.combatEffects.playZombieHit(x, y),
      onPropHit: (x, y) => this.combatEffects.playBulletImpact(x, y),
    });

    // Prevent unnatural overlap and wire projectile impacts
    this.physics.add.collider(this.player, this.zombieSpawnSystem.group);
    this.physics.add.collider(this.zombieSpawnSystem.group, this.zombieSpawnSystem.group);
    this.physics.add.collider(this.zombieSpawnSystem.group, this.worldMap.staticProps);
    this.physics.add.collider(this.zombieSpawnSystem.group, this.lootSystem.containersGroup);

    this.physics.add.overlap(
      this.projectileSystem.group,
      this.zombieSpawnSystem.group,
      this.projectileSystem.handleZombieCollision,
    );
    this.physics.add.collider(
      this.projectileSystem.group,
      this.worldMap.staticProps,
      this.projectileSystem.handlePropCollision,
    );
    this.physics.add.collider(
      this.projectileSystem.group,
      this.lootSystem.containersGroup,
      this.projectileSystem.handlePropCollision,
    );

    // Input & mobile controls
    this.joystick = new VirtualJoystick(this);
    this.mobileCombat = new MobileCombatControls(this, {
      onReloadRequested: () => this.weaponSystem.startReload(this.time.now, this.player.isAlive),
      onPickupRequested: () => this.handlePickupInteract(),
      onWeaponSelected: (slot) => this.handleWeaponSelect(slot),
    });
    this.inputSystem = new InputSystem(this, this.joystick, this.mobileCombat);

    // Initial HUD & Inventory state
    this.hud.updateHealth(this.player.health.current, this.player.health.max);
    this.hud.updateHostilesAndCoins(
      this.zombieSpawnSystem.getActiveCount(),
      this.zombieSpawnSystem.getMaxCount(),
      this.inventorySystem.getCoins(),
    );
    this.lootSystem.syncInventoryAmmo(this.weaponSystem, this.inventorySystem);
    this.inventoryPanel.updateSnapshot(this.inventorySystem.getSnapshot());
    this.syncWeaponHud(this.time.now);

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
      this.projectileSystem.destroy();
      this.combatEffects.destroy();
      this.zombieSpawnSystem.destroy();
      this.lootSystem.destroy();
    });
  }

  public override update(time: number, delta: number): void {
    const movementInput = this.inputSystem.getMovementInput();
    const combatInput = this.inputSystem.getCombatInput();

    this.player.applyMovement(movementInput);
    this.player.applyAim(combatInput.aimWorldX, combatInput.aimWorldY, movementInput, delta);

    this.weaponSystem.update(time, this.player.isAlive);

    if (combatInput.toggleInventoryPressed) {
      this.inventoryPanel.toggle();
    }

    if (this.player.isAlive) {
      if (combatInput.requestedWeaponSlot !== null) {
        this.handleWeaponSelect(combatInput.requestedWeaponSlot);
      }

      if (combatInput.reloadPressed) {
        this.weaponSystem.startReload(time, this.player.isAlive);
      }

      if (combatInput.pickupPressed) {
        this.handlePickupInteract();
      }

      if (combatInput.useMedkitPressed) {
        this.handleUseMedkit();
      }

      if (combatInput.fireHeld) {
        const fireEvent = this.weaponSystem.tryFire(
          time,
          this.player.rotation,
          this.player.isAlive,
        );
        if (fireEvent) {
          const muzzle = this.player.getMuzzlePosition(fireEvent.weapon.muzzleOffsetPx);
          this.projectileSystem.spawnFireEvent(muzzle.x, muzzle.y, fireEvent);
          this.combatEffects.playMuzzleFlash(
            muzzle.x,
            muzzle.y,
            this.player.rotation,
            fireEvent.weapon.tracerTint,
          );
          this.lootSystem.syncInventoryAmmo(this.weaponSystem, this.inventorySystem);
        }
      }

      // Check nearby loot prompt
      const isTouch = Boolean(this.sys.game.device.input.touch && !combatInput.hasExplicitAim);
      const nearby = this.lootSystem.getNearestInteractable(
        this.player.x,
        this.player.y,
        isTouch,
      );
      this.hud.setInteractionPrompt(nearby ? nearby.promptText : null);
      this.mobileCombat.setPickupAvailable(Boolean(nearby));
    }

    this.projectileSystem.update();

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
    this.hud.updateHostilesAndCoins(
      this.zombieSpawnSystem.getActiveCount(),
      this.zombieSpawnSystem.getMaxCount(),
      this.inventorySystem.getCoins(),
    );
    this.lootSystem.syncInventoryAmmo(this.weaponSystem, this.inventorySystem);
    this.inventoryPanel.updateSnapshot(this.inventorySystem.getSnapshot());
    this.syncWeaponHud(time);
  }

  private handlePickupInteract(): void {
    if (!this.player.isAlive) {
      return;
    }

    const outcome = this.lootSystem.tryInteract(
      this.player.x,
      this.player.y,
      this.player.isAlive,
      this.player.health,
      this.weaponSystem,
      this.inventorySystem,
    );

    if (outcome) {
      this.hud.showPickupNotification(outcome.message, outcome.hexColor);
    }
  }

  private handleUseMedkit(): void {
    const outcome = this.lootSystem.useStoredMedkit(
      this.player.isAlive,
      this.player.health,
      this.inventorySystem,
    );
    if (outcome) {
      this.hud.showPickupNotification(outcome.message, outcome.hexColor);
    }
  }

  private handleWeaponSelect(slot: WeaponSlotIndex): void {
    if (this.weaponSystem.switchWeapon(slot, this.player.isAlive)) {
      const activeCfg = this.weaponSystem.getActiveConfig();
      this.player.setWeaponVisual(activeCfg.textureKey);
      this.mobileCombat.setActiveWeapon(activeCfg.id);
    }
  }

  private syncWeaponHud(nowMs: number): void {
    const activeCfg = this.weaponSystem.getActiveConfig();
    const activeState = this.weaponSystem.getActiveState(nowMs);
    this.hud.updateWeaponState(activeCfg, activeState);
    this.mobileCombat.setActiveWeapon(activeCfg.id);
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setZoom(computeResponsiveZoom(gameSize.width, gameSize.height));
    this.hud.resize(gameSize.width, gameSize.height);
    this.inventoryPanel.resize(gameSize.width, gameSize.height);
    this.mobileCombat.resize(gameSize.width, gameSize.height);
  }

  private returnToMenu(): void {
    this.scene.start(SCENE_KEYS.MAIN_MENU);
  }
}
