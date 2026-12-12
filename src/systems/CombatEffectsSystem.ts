import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { TEXTURE_KEYS } from '@/types/game.types';

/**
 * Pure visual FX layer for muzzle flashes, bullet impact sparks,
 * zombie hit splatters, and death bursts.
 */
export class CombatEffectsSystem {
  private readonly scene: Phaser.Scene;
  private readonly sparkEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly bloodEmitter: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.sparkEmitter = scene.add
      .particles(0, 0, TEXTURE_KEYS.PARTICLE_DOT, {
        emitting: false,
        lifespan: { min: 110, max: 200 },
        speed: { min: 90, max: 220 },
        scale: { start: 0.55, end: 0 },
        alpha: { start: 0.95, end: 0 },
        tint: [THEME.colors.sparkImpact, 0xffffff],
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(14);

    this.bloodEmitter = scene.add
      .particles(0, 0, TEXTURE_KEYS.PARTICLE_DOT, {
        emitting: false,
        lifespan: { min: 160, max: 320 },
        speed: { min: 70, max: 210 },
        scale: { start: 0.75, end: 0.1 },
        alpha: { start: 0.9, end: 0 },
        tint: [THEME.colors.zombieWound, THEME.colors.dangerRed, 0x4b1212],
      })
      .setDepth(13);
  }

  public playMuzzleFlash(x: number, y: number, angleRad: number, tint: number): void {
    const flash = this.scene.add
      .image(x, y, TEXTURE_KEYS.MUZZLE_FLASH)
      .setOrigin(0.08, 0.5)
      .setRotation(angleRad)
      .setTint(tint)
      .setScale(0.95)
      .setAlpha(0.95)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(12);

    this.scene.tweens.add({
      targets: flash,
      scaleX: 1.35,
      scaleY: 0.7,
      alpha: 0,
      duration: 60,
      ease: 'Quad.easeOut',
      onComplete: () => flash.destroy(),
    });
  }

  public playBulletImpact(x: number, y: number): void {
    this.sparkEmitter.explode(5, x, y);
  }

  public playZombieHit(x: number, y: number): void {
    this.bloodEmitter.explode(7, x, y);
  }

  public playZombieDeath(x: number, y: number): void {
    this.bloodEmitter.explode(16, x, y);

    // Temporary ground blood pool that fades out cleanly
    const stain = this.scene.add
      .circle(x, y, 16, 0x4f1313, 0.6)
      .setDepth(3);

    this.scene.tweens.add({
      targets: stain,
      alpha: 0,
      scale: 1.25,
      duration: 3200,
      ease: 'Sine.easeOut',
      onComplete: () => stain.destroy(),
    });
  }

  public destroy(): void {
    this.sparkEmitter.destroy();
    this.bloodEmitter.destroy();
  }
}
