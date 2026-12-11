import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import type { Vector2D } from '@/types/game.types';

/**
 * Lightweight touch virtual joystick for mobile and tablet viewports.
 * Activates automatically on touch drag and stays invisible on desktop mouse/keyboard.
 */
export class VirtualJoystick {
  private readonly base: Phaser.GameObjects.Arc;
  private readonly thumb: Phaser.GameObjects.Arc;
  private readonly maxRadius = 52;
  private activePointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private vector: Vector2D = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    this.base = scene.add
      .circle(0, 0, this.maxRadius, THEME.colors.bgSecondary, 0.45)
      .setStrokeStyle(2, THEME.colors.steelBorder, 0.85)
      .setScrollFactor(0)
      .setDepth(100)
      .setVisible(false);

    this.thumb = scene.add
      .circle(0, 0, 22, THEME.colors.hazardYellow, 0.75)
      .setStrokeStyle(2, 0xffffff, 0.5)
      .setScrollFactor(0)
      .setDepth(101)
      .setVisible(false);

    scene.input.on('pointerdown', this.handlePointerDown, this);
    scene.input.on('pointermove', this.handlePointerMove, this);
    scene.input.on('pointerup', this.handlePointerUp, this);
    scene.input.on('pointerupoutside', this.handlePointerUp, this);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', this.handlePointerDown, this);
      scene.input.off('pointermove', this.handlePointerMove, this);
      scene.input.off('pointerup', this.handlePointerUp, this);
      scene.input.off('pointerupoutside', this.handlePointerUp, this);
    });
  }

  public isActive(): boolean {
    return this.activePointerId !== null;
  }

  public getVector(): Vector2D {
    return this.vector;
  }

  private handlePointerDown(
    pointer: Phaser.Input.Pointer,
    currentlyOver: Phaser.GameObjects.GameObject[],
  ): void {
    // Ignore clicks on interactive UI buttons or non-touch pointers unless no other active pointer
    if (currentlyOver.length > 0 || !pointer.wasTouch || this.activePointerId !== null) {
      return;
    }

    this.activePointerId = pointer.id;
    this.originX = pointer.x;
    this.originY = pointer.y;
    this.vector = { x: 0, y: 0 };

    this.base.setPosition(this.originX, this.originY).setVisible(true);
    this.thumb.setPosition(this.originX, this.originY).setVisible(true);
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId) {
      return;
    }

    const dx = pointer.x - this.originX;
    const dy = pointer.y - this.originY;
    const distance = Math.hypot(dx, dy);

    if (distance <= 4) {
      this.vector = { x: 0, y: 0 };
      this.thumb.setPosition(this.originX, this.originY);
      return;
    }

    const clampedDistance = Math.min(distance, this.maxRadius);
    const nx = dx / distance;
    const ny = dy / distance;
    const strength = clampedDistance / this.maxRadius;

    this.vector = {
      x: nx * strength,
      y: ny * strength,
    };

    this.thumb.setPosition(
      this.originX + nx * clampedDistance,
      this.originY + ny * clampedDistance,
    );
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId) {
      return;
    }

    this.activePointerId = null;
    this.vector = { x: 0, y: 0 };
    this.base.setVisible(false);
    this.thumb.setVisible(false);
  }
}
