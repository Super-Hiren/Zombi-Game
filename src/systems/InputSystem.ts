import Phaser from 'phaser';
import type { MovementInput } from '@/types/game.types';
import type { VirtualJoystick } from '@/ui/VirtualJoystick';

interface WasdKeys {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
}

/**
 * Collects normalized 2D movement input from WASD / Arrow keys
 * and falls back to the touch VirtualJoystick on mobile devices.
 */
export class InputSystem {
  private readonly wasd?: WasdKeys;
  private readonly cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private readonly joystick?: VirtualJoystick;

  constructor(scene: Phaser.Scene, joystick?: VirtualJoystick) {
    this.joystick = joystick;

    if (scene.input.keyboard) {
      this.wasd = scene.input.keyboard.addKeys('W,A,S,D') as WasdKeys;
      this.cursors = scene.input.keyboard.createCursorKeys();
    }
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
}
