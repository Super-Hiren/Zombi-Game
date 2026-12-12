import Phaser from 'phaser';
import type { LootItemConfig, LootItemSnapshot, LootItemType } from '@/types/game.types';

/**
 * Reusable collectible ground loot item with configurable type, texture,
 * quantity, pickup radius, and atomic single-collection cleanup.
 */
export class LootItem extends Phaser.GameObjects.Sprite {
  public readonly id: string;
  public readonly itemType: LootItemType;
  public readonly config: LootItemConfig;
  public readonly quantity: number;
  public readonly pickupRadius: number;

  private readonly glowRing: Phaser.GameObjects.Arc;
  private collected = false;

  constructor(
    scene: Phaser.Scene,
    id: string,
    x: number,
    y: number,
    config: LootItemConfig,
    quantity: number,
    pickupRadius = config.pickupRadius,
  ) {
    super(scene, x, y, config.textureKey);
    this.id = id;
    this.itemType = config.type;
    this.config = config;
    this.quantity = quantity;
    this.pickupRadius = pickupRadius;

    this.glowRing = scene.add
      .circle(x, y, 16, config.accentColor, 0.14)
      .setStrokeStyle(1.5, config.accentColor, 0.6)
      .setDepth(5);

    scene.add.existing(this);
    this.setDepth(6);

    // Subtle idle pulse so ground loot stays readable on dark asphalt
    scene.tweens.add({
      targets: this.glowRing,
      scale: 1.24,
      alpha: 0.35,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  public get isCollected(): boolean {
    return this.collected;
  }

  public isWithinPickupRange(x: number, y: number): boolean {
    if (this.collected || !this.active) {
      return false;
    }
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy <= this.pickupRadius * this.pickupRadius;
  }

  public distanceSqTo(x: number, y: number): number {
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy;
  }

  public playPopFrom(originX: number, originY: number): void {
    const targetX = this.x;
    const targetY = this.y;
    this.setPosition(originX, originY);
    this.glowRing.setPosition(originX, originY);

    this.scene.tweens.add({
      targets: [this, this.glowRing],
      x: targetX,
      y: targetY,
      duration: 210,
      ease: 'Back.easeOut',
    });
  }

  /**
   * Atomically marks this item as collected to prevent duplicate pickups,
   * plays a brief pickup pop, and invokes onComplete for disposal.
   */
  public markCollected(onComplete: (item: LootItem) => void): boolean {
    if (this.collected || !this.active) {
      return false;
    }

    this.collected = true;
    this.glowRing.setVisible(false);

    if (!this.scene) {
      onComplete(this);
      return true;
    }

    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 16,
      scale: 1.25,
      alpha: 0,
      duration: 150,
      ease: 'Quad.easeOut',
      onComplete: () => {
        onComplete(this);
      },
    });

    return true;
  }

  public toSnapshot(): LootItemSnapshot {
    return {
      id: this.id,
      type: this.itemType,
      x: this.x,
      y: this.y,
      quantity: this.quantity,
      collected: this.collected,
    };
  }

  public override destroy(fromScene?: boolean): void {
    if (this.scene) {
      this.scene.tweens.killTweensOf(this);
      this.scene.tweens.killTweensOf(this.glowRing);
    }
    this.glowRing.destroy();
    super.destroy(fromScene);
  }
}
