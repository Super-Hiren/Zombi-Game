import Phaser from 'phaser';
import type { CombatInput, MovementInput, WeaponSlotIndex } from '@/types/game.types';
import type { MobileCombatControls } from '@/ui/MobileCombatControls';
import type { VirtualJoystick } from '@/ui/VirtualJoystick';

interface WasdKeys {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
}

interface CombatKeys {
  SPACE: Phaser.Input.Keyboard.Key;
  R: Phaser.Input.Keyboard.Key;
  E: Phaser.Input.Keyboard.Key;
  H: Phaser.Input.Keyboard.Key;
  I: Phaser.Input.Keyboard.Key;
  ONE: Phaser.Input.Keyboard.Key;
  TWO: Phaser.Input.Keyboard.Key;
  THREE: Phaser.Input.Keyboard.Key;
}

/**
 * Collects normalized 2D movement input (WASD / Arrows + touch VirtualJoystick)
 * and combat input (mouse aim, left click / Space fire, R reload, 1-3 switch,
 * and mobile touch combat buttons).
 */
export class InputSystem {
  private readonly scene: Phaser.Scene;
  private readonly wasd?: WasdKeys;
  private readonly cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private readonly combatKeys?: CombatKeys;
  private readonly joystick?: VirtualJoystick;
  private readonly mobileCombat?: MobileCombatControls;

  private mouseAimActive = false;
  private mouseLeftFireHeld = false;
  private lastMouseScreenX = 0;
  private lastMouseScreenY = 0;

  constructor(
    scene: Phaser.Scene,
    joystick?: VirtualJoystick,
    mobileCombat?: MobileCombatControls,
  ) {
    this.scene = scene;
    this.joystick = joystick;
    this.mobileCombat = mobileCombat;

    if (scene.input.keyboard) {
      this.wasd = scene.input.keyboard.addKeys('W,A,S,D') as WasdKeys;
      this.cursors = scene.input.keyboard.createCursorKeys();
      this.combatKeys = scene.input.keyboard.addKeys('SPACE,R,E,H,I,ONE,TWO,THREE') as CombatKeys;
    }

    scene.input.on('pointermove', this.handlePointerMove, this);
    scene.input.on('pointerdown', this.handlePointerDown, this);
    scene.input.on('pointerup', this.handlePointerUp, this);
    scene.input.on('pointerupoutside', this.handlePointerUp, this);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointermove', this.handlePointerMove, this);
      scene.input.off('pointerdown', this.handlePointerDown, this);
      scene.input.off('pointerup', this.handlePointerUp, this);
      scene.input.off('pointerupoutside', this.handlePointerUp, this);
    });
  }

  public getMovementInput(): MovementInput {
    let moveX = 0;
    let moveY = 0;

    if (this.wasd && this.cursors) {
      if (this.wasd.A.isDown || this.cursors.left.isDown) moveX -= 1;
      if (this.wasd.D.isDown || this.cursors.right.isDown) moveX += 1;
      if (this.wasd.W.isDown || this.cursors.up.isDown) moveY -= 1;
      if (this.wasd.S.isDown || this.cursors.down.isDown) moveY += 1;
    }

    if (moveX !== 0 || moveY !== 0) {
      const length = Math.hypot(moveX, moveY);
      return {
        moveX: moveX / length,
        moveY: moveY / length,
        source: 'keyboard',
      };
    }

    if (this.joystick && this.joystick.isActive()) {
      const vec = this.joystick.getVector();
      if (vec.x !== 0 || vec.y !== 0) {
        return {
          moveX: vec.x,
          moveY: vec.y,
          source: 'touch',
        };
      }
    }

    return {
      moveX: 0,
      moveY: 0,
      source: 'none',
    };
  }

  public getCombatInput(): CombatInput {
    let aimWorldX: number | null = null;
    let aimWorldY: number | null = null;

    if (this.mouseAimActive) {
      const worldPoint = this.scene.cameras.main.getWorldPoint(
        this.lastMouseScreenX,
        this.lastMouseScreenY,
      );
      aimWorldX = worldPoint.x;
      aimWorldY = worldPoint.y;
    }

    const spaceHeld = Boolean(this.combatKeys?.SPACE.isDown);
    const touchFireHeld = Boolean(this.mobileCombat?.isFireHeld());
    const reloadPressed = Boolean(
      this.combatKeys && Phaser.Input.Keyboard.JustDown(this.combatKeys.R),
    );
    const pickupPressed = Boolean(
      this.combatKeys && Phaser.Input.Keyboard.JustDown(this.combatKeys.E),
    );
    const useMedkitPressed = Boolean(
      this.combatKeys && Phaser.Input.Keyboard.JustDown(this.combatKeys.H),
    );
    const toggleInventoryPressed = Boolean(
      this.combatKeys && Phaser.Input.Keyboard.JustDown(this.combatKeys.I),
    );

    let requestedWeaponSlot: WeaponSlotIndex | null = null;
    if (this.combatKeys) {
      if (Phaser.Input.Keyboard.JustDown(this.combatKeys.ONE)) {
        requestedWeaponSlot = 1;
      } else if (Phaser.Input.Keyboard.JustDown(this.combatKeys.TWO)) {
        requestedWeaponSlot = 2;
      } else if (Phaser.Input.Keyboard.JustDown(this.combatKeys.THREE)) {
        requestedWeaponSlot = 3;
      }
    }

    return {
      aimWorldX,
      aimWorldY,
      hasExplicitAim: this.mouseAimActive,
      fireHeld: this.mouseLeftFireHeld || spaceHeld || touchFireHeld,
      reloadPressed,
      requestedWeaponSlot,
      pickupPressed,
      useMedkitPressed,
      toggleInventoryPressed,
    };
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.wasTouch) {
      this.mouseAimActive = false;
      return;
    }

    this.mouseAimActive = true;
    this.lastMouseScreenX = pointer.x;
    this.lastMouseScreenY = pointer.y;
  }

  private handlePointerDown(
    pointer: Phaser.Input.Pointer,
    currentlyOver: Phaser.GameObjects.GameObject[],
  ): void {
    if (pointer.wasTouch) {
      this.mouseAimActive = false;
      this.mouseLeftFireHeld = false;
      return;
    }

    this.mouseAimActive = true;
    this.lastMouseScreenX = pointer.x;
    this.lastMouseScreenY = pointer.y;

    // Only fire on world clicks, ignoring interactive HUD buttons
    if (currentlyOver.length === 0 && pointer.leftButtonDown()) {
      this.mouseLeftFireHeld = true;
    }
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    if (!pointer.wasTouch && !pointer.leftButtonDown()) {
      this.mouseLeftFireHeld = false;
    }
  }
}
