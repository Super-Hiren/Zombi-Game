import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import {
  TEXTURE_KEYS,
  type LootContainerSnapshot,
  type LootContainerSpec,
} from '@/types/game.types';

/**
 * Static world supply crate / container that blocks movement cleanly
 * and can be searched once to drop loot items.
 */
export class LootContainer extends Phaser.Physics.Arcade.Sprite {
  public readonly id: string;
  public readonly kind: LootContainerSpec['kind'];
  public readonly interactRadius: number;

  private readonly beaconRing: Phaser.GameObjects.Arc;
  private opened = false;

  constructor(
    scene: Phaser.Scene,
    spec: LootContainerSpec,
    interactRadius: number,
  ) {
    super(scene, spec.x, spec.y, TEXTURE_KEYS.CONTAINER_SUPPLY_CLOSED);
    this.id = spec.id;
    this.kind = spec.kind;
    this.interactRadius = interactRadius;

    const ringColor =
      spec.kind === 'medical_cache'
        ? THEME.colors.lootMedkit
        : spec.kind === 'ammo_crate'
          ? THEME.colors.lootRifle
          : THEME.colors.hazardYellow;

    this.beaconRing = scene.add
      .circle(spec.x, spec.y, 32, ringColor, 0.08)
      .setStrokeStyle(1.5, ringColor, 0.55)
      .setDepth(4);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setDepth(5);
    if (spec.angleDeg) {
      this.setAngle(spec.angleDeg);
    }

    const body = this.body as Phaser.Physics.Arcade.StaticBody;
    body.updateFromGameObject();

    scene.tweens.add({
      targets: this.beaconRing,
      scale: 1.14,
      alpha: 0.25,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  public get isOpened(): boolean {
    return this.opened;
  }

  public isWithinInteractRange(x: number, y: number): boolean {
    if (this.opened || !this.active) {
      return false;
    }
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy <= this.interactRadius * this.interactRadius;
  }

  public distanceSqTo(x: number, y: number): number {
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy;
  }

  public tryOpen(): boolean {
    if (this.opened || !this.active) {
      return false;
    }

    this.opened = true;
    this.setTexture(TEXTURE_KEYS.CONTAINER_SUPPLY_OPEN);
    if (this.scene) {
      this.scene.tweens.killTweensOf(this.beaconRing);
    }
    this.beaconRing.setVisible(false);
    return true;
  }

  public toSnapshot(): LootContainerSnapshot {
    return {
      id: this.id,
      kind: this.kind,
      x: this.x,
      y: this.y,
      opened: this.opened,
    };
  }

  public override destroy(fromScene?: boolean): void {
    if (this.scene) {
      this.scene.tweens.killTweensOf(this.beaconRing);
    }
    this.beaconRing.destroy();
    super.destroy(fromScene);
  }
}
