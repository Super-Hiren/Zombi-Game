import Phaser from 'phaser';
import type { GameSettings } from '@/types/game.types';
import { THEME } from '@/config/theme';

export const GAME_SETTINGS: GameSettings = {
  title: 'DEADZONE: LAST SURVIVORS',
  subtitle: 'OUTBREAK SECTOR // FOUNDATION BUILD',
  version: 'v0.1.0',
  world: {
    width: 2400,
    height: 1800,
    gridSize: 120,
    perimeterThickness: 28,
  },
  player: {
    maxHp: 100,
    maxSpeed: 290,
    acceleration: 1850,
    drag: 1500,
    bodyRadius: 18,
    rotationLerp: 0.22,
  },
  zombies: {
    maxHp: 60,
    moveSpeed: 135,
    bodyRadius: 18,
    rotationLerp: 0.16,
    detectionRange: 1450,
    attackRange: 52,
    attackDamage: 12,
    attackCooldownMs: 1100,
  },
  zombieSpawn: {
    initialCount: 5,
    maxZombies: 20,
    spawnIntervalMs: 3800,
    minDistanceFromPlayer: 430,
    propClearanceRadius: 56,
    maxSpawnAttempts: 24,
  },
  camera: {
    followLerpX: 0.12,
    followLerpY: 0.12,
    baseReferenceWidth: 1280,
    minZoom: 0.72,
    maxZoom: 1.15,
  },
};

/**
 * Computes an appropriate camera zoom level for the current viewport size
 * so desktop and mobile players keep balanced situational awareness.
 */
export function computeResponsiveZoom(width: number, height: number): number {
  const shortestSide = Math.min(width, height);
  const longestSide = Math.max(width, height);

  // Use a balanced blend so phones don't feel claustrophobic and 4K doesn't zoom out too far.
  const scaleFactor = (longestSide * 0.65 + shortestSide * 0.35) / GAME_SETTINGS.camera.baseReferenceWidth;
  return Phaser.Math.Clamp(
    scaleFactor,
    GAME_SETTINGS.camera.minZoom,
    GAME_SETTINGS.camera.maxZoom,
  );
}

/**
 * Creates the root Phaser 3 game configuration.
 * Networking (Colyseus) is intentionally deferred to a future milestone.
 */
export function createPhaserConfig(
  scenes: Phaser.Types.Scenes.SceneType[],
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: THEME.colors.bgPrimary,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      min: {
        width: 320,
        height: 320,
      },
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
    },
    input: {
      activePointers: 3,
    },
    scene: scenes,
  };
}
