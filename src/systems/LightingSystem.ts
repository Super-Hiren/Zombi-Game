import Phaser from 'phaser';
import { TEXTURE_KEYS } from '@/types/game.types';

export interface WorldLightPoint {
  x: number;
  y: number;
}

/**
 * High-performance screen-space darkness & flashlight lighting overlay.
 * Uses a single RenderTexture and reusable stamp images to carve out the
 * survivor's ambient aura, smooth-edged flashlight beam, and street light pools.
 */
export class LightingSystem {
  private readonly scene: Phaser.Scene;
  private readonly darknessRt: Phaser.GameObjects.RenderTexture;
  private readonly auraStamp: Phaser.GameObjects.Image;
  private readonly coneStamp: Phaser.GameObjects.Image;
  private readonly poolStamp: Phaser.GameObjects.Image;
  private readonly streetLights: ReadonlyArray<WorldLightPoint>;

  constructor(
    scene: Phaser.Scene,
    streetLights: ReadonlyArray<WorldLightPoint> = [],
  ) {
    this.scene = scene;
    this.streetLights = streetLights;

    this.darknessRt = scene.add
      .renderTexture(0, 0, scene.scale.width, scene.scale.height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(72);

    this.auraStamp = scene.make
      .image({ key: TEXTURE_KEYS.LIGHT_AURA, add: false })
      .setOrigin(0.5);

    this.coneStamp = scene.make
      .image({ key: TEXTURE_KEYS.FLASHLIGHT_CONE, add: false })
      .setOrigin(0, 0.5);

    this.poolStamp = scene.make
      .image({ key: TEXTURE_KEYS.LIGHT_AURA, add: false })
      .setOrigin(0.5)
      .setAlpha(0.65);
  }

  public update(
    playerX: number,
    playerY: number,
    playerRotation: number,
    playerAlive: boolean,
  ): void {
    const cam = this.scene.cameras.main;
    const zoom = cam.zoom;
    const view = cam.worldView;

    this.darknessRt.clear();
    this.darknessRt.fill(0x05080e, 0.52);

    // Street light ambient pools (only those near the camera viewport)
    const pad = 220;
    this.poolStamp.setScale(0.75 * zoom);
    for (const light of this.streetLights) {
      if (
        light.x < view.x - pad ||
        light.x > view.right + pad ||
        light.y < view.y - pad ||
        light.y > view.bottom + pad
      ) {
        continue;
      }
      const lx = (light.x - view.x) * zoom;
      const ly = (light.y - view.y) * zoom;
      this.darknessRt.erase(this.poolStamp, lx, ly);
    }

    const px = (playerX - view.x) * zoom;
    const py = (playerY - view.y) * zoom;

    this.auraStamp.setScale((playerAlive ? 1.08 : 0.72) * zoom);
    this.darknessRt.erase(this.auraStamp, px, py);

    if (playerAlive) {
      this.coneStamp.setScale(zoom).setRotation(playerRotation);
      this.darknessRt.erase(
        this.coneStamp,
        px + Math.cos(playerRotation) * 10 * zoom,
        py + Math.sin(playerRotation) * 10 * zoom,
      );
    }
  }

  public resize(width: number, height: number): void {
    this.darknessRt.resize(Math.max(1, width), Math.max(1, height));
  }

  public destroy(): void {
    this.auraStamp.destroy();
    this.coneStamp.destroy();
    this.poolStamp.destroy();
    this.darknessRt.destroy();
  }
}
