import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { TEXTURE_KEYS } from '@/types/game.types';

/**
 * Generates original procedural placeholder textures so the foundation build
 * runs offline with zero external or copyrighted assets.
 */
export function generateProceduralTextures(scene: Phaser.Scene): void {
  createGroundAsphaltTexture(scene);
  createSurvivorTexture(scene);
  createZombieTexture(scene);
  createCrateTexture(scene);
  createBarrierTexture(scene);
  createFlashlightConeTexture(scene);
}

function createGroundAsphaltTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.GROUND_ASPHALT)) {
    return;
  }

  const size = 240;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(THEME.colors.asphaltBase, 1);
  gfx.fillRect(0, 0, size, size);

  // Subtle asphalt grain specks (deterministic positions so tiling stays clean).
  gfx.fillStyle(THEME.colors.asphaltSpeck, 0.7);
  for (let i = 0; i < 48; i += 1) {
    const px = (i * 53 + 17) % size;
    const py = (i * 89 + 31) % size;
    const radius = (i % 3) + 1;
    gfx.fillCircle(px, py, radius);
  }

  // Faint surface cracks
  gfx.lineStyle(1, 0x0d1117, 0.65);
  gfx.beginPath();
  gfx.moveTo(28, 42);
  gfx.lineTo(54, 58);
  gfx.lineTo(66, 82);
  gfx.moveTo(154, 148);
  gfx.lineTo(176, 166);
  gfx.lineTo(192, 160);
  gfx.strokePath();

  // Subtle sector tile grid lines
  gfx.lineStyle(1, THEME.colors.gridLine, 0.45);
  gfx.strokeRect(0, 0, size, size);
  gfx.lineBetween(size / 2, 0, size / 2, size);
  gfx.lineBetween(0, size / 2, size, size / 2);

  gfx.generateTexture(TEXTURE_KEYS.GROUND_ASPHALT, size, size);
  gfx.destroy();
}

function createSurvivorTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.PLAYER_SURVIVOR)) {
    return;
  }

  const size = 64;
  const cx = size / 2;
  const cy = size / 2;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  // Ground contact shadow
  gfx.fillStyle(0x000000, 0.42);
  gfx.fillCircle(cx - 2, cy + 3, 21);

  // Backpack / tactical pack on back (facing right = +X, so back is -X)
  gfx.fillStyle(0x1f2730, 1);
  gfx.fillRoundedRect(cx - 20, cy - 11, 10, 22, 4);
  gfx.lineStyle(1.5, 0x0c1015, 1);
  gfx.strokeRoundedRect(cx - 20, cy - 11, 10, 22, 4);

  // Shoulders / torso (unarmed survivor silhouette)
  gfx.fillStyle(THEME.colors.survivorSuit, 1);
  gfx.fillEllipse(cx - 1, cy, 24, 34);
  gfx.lineStyle(2, 0x10161d, 1);
  gfx.strokeEllipse(cx - 1, cy, 24, 34);

  // Tactical vest chest detail
  gfx.fillStyle(THEME.colors.survivorVest, 1);
  gfx.fillRoundedRect(cx - 7, cy - 11, 14, 22, 5);

  // Arms slightly forward in ready stance (no weapons)
  gfx.fillStyle(THEME.colors.survivorSuit, 1);
  gfx.fillCircle(cx + 8, cy - 14, 5.5);
  gfx.fillCircle(cx + 8, cy + 14, 5.5);
  gfx.fillStyle(THEME.colors.survivorHead, 1);
  gfx.fillCircle(cx + 12, cy - 13, 3.5);
  gfx.fillCircle(cx + 12, cy + 13, 3.5);

  // Head / helmet
  gfx.fillStyle(THEME.colors.survivorHelmet, 1);
  gfx.fillCircle(cx + 1, cy, 11.5);
  gfx.lineStyle(2, 0x151b14, 1);
  gfx.strokeCircle(cx + 1, cy, 11.5);

  // Directional headlamp / visor cue facing +X
  gfx.fillStyle(THEME.colors.visorGlow, 0.95);
  gfx.fillRoundedRect(cx + 9, cy - 4.5, 4, 9, 2);

  gfx.generateTexture(TEXTURE_KEYS.PLAYER_SURVIVOR, size, size);
  gfx.destroy();
}

function createZombieTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.ZOMBIE_WALKER)) {
    return;
  }

  const size = 64;
  const cx = size / 2;
  const cy = size / 2;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  // Ground contact shadow
  gfx.fillStyle(0x000000, 0.44);
  gfx.fillCircle(cx - 2, cy + 3, 20);

  // Outstretched zombie arms reaching forward (+X)
  gfx.fillStyle(THEME.colors.zombieClothes, 1);
  gfx.fillRoundedRect(cx + 2, cy - 17, 16, 7, 3);
  gfx.fillRoundedRect(cx + 2, cy + 10, 16, 7, 3);

  gfx.fillStyle(THEME.colors.zombieSkin, 1);
  gfx.fillCircle(cx + 19, cy - 13.5, 4);
  gfx.fillCircle(cx + 19, cy + 13.5, 4);

  // Hunched tattered torso / shoulders
  gfx.fillStyle(THEME.colors.zombieClothes, 1);
  gfx.fillEllipse(cx - 2, cy, 24, 32);
  gfx.lineStyle(2, 0x0f120e, 1);
  gfx.strokeEllipse(cx - 2, cy, 24, 32);

  // Dark stain / torn fabric detail
  gfx.fillStyle(THEME.colors.zombieArmorTear, 1);
  gfx.fillEllipse(cx - 5, cy - 4, 12, 16);
  gfx.fillStyle(THEME.colors.zombieWound, 0.85);
  gfx.fillCircle(cx + 3, cy + 6, 4);

  // Decayed head slightly tilted forward
  gfx.fillStyle(THEME.colors.zombieSkin, 1);
  gfx.fillCircle(cx + 3, cy, 10.5);
  gfx.lineStyle(2, 0x161b14, 1);
  gfx.strokeCircle(cx + 3, cy, 10.5);

  // Sunken dark eye sockets / wound cue facing +X
  gfx.fillStyle(THEME.colors.zombieWound, 0.95);
  gfx.fillCircle(cx + 8, cy - 3.5, 2.2);
  gfx.fillCircle(cx + 8, cy + 3.5, 2.2);

  gfx.generateTexture(TEXTURE_KEYS.ZOMBIE_WALKER, size, size);
  gfx.destroy();
}

function createCrateTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.CRATE_PROP)) {
    return;
  }

  const size = 64;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(0x000000, 0.35);
  gfx.fillRoundedRect(4, 6, size - 4, size - 4, 4);

  gfx.fillStyle(THEME.colors.crateBody, 1);
  gfx.fillRoundedRect(2, 2, size - 6, size - 6, 4);

  gfx.lineStyle(3, THEME.colors.crateTrim, 1);
  gfx.strokeRect(6, 6, size - 14, size - 14);
  gfx.lineBetween(6, 6, size - 8, size - 8);
  gfx.lineBetween(size - 8, 6, 6, size - 8);

  gfx.lineStyle(2, 0x1b1612, 1);
  gfx.strokeRoundedRect(2, 2, size - 6, size - 6, 4);

  gfx.generateTexture(TEXTURE_KEYS.CRATE_PROP, size, size);
  gfx.destroy();
}

function createBarrierTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.BARRIER_PROP)) {
    return;
  }

  const width = 96;
  const height = 34;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(0x000000, 0.38);
  gfx.fillRoundedRect(3, 5, width - 4, height - 4, 5);

  gfx.fillStyle(THEME.colors.barrierBody, 1);
  gfx.fillRoundedRect(1, 1, width - 4, height - 6, 5);

  // Hazard stripes
  gfx.fillStyle(THEME.colors.barrierStripe, 0.9);
  for (let x = 10; x < width - 18; x += 22) {
    gfx.fillRect(x, 5, 10, height - 14);
  }

  gfx.lineStyle(2, 0x181c22, 1);
  gfx.strokeRoundedRect(1, 1, width - 4, height - 6, 5);

  gfx.generateTexture(TEXTURE_KEYS.BARRIER_PROP, width, height);
  gfx.destroy();
}

function createFlashlightConeTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.FLASHLIGHT_CONE)) {
    return;
  }

  const width = 260;
  const height = 180;
  const originX = 0;
  const originY = height / 2;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  // Layered soft triangles for an atmospheric headlamp cone
  const layers = [
    { len: 250, halfSpread: 84, alpha: 0.04 },
    { len: 210, halfSpread: 66, alpha: 0.06 },
    { len: 165, halfSpread: 48, alpha: 0.07 },
    { len: 110, halfSpread: 30, alpha: 0.08 },
  ];

  for (const layer of layers) {
    gfx.fillStyle(0xdbeeff, layer.alpha);
    gfx.fillTriangle(
      originX,
      originY,
      layer.len,
      originY - layer.halfSpread,
      layer.len,
      originY + layer.halfSpread,
    );
  }

  gfx.generateTexture(TEXTURE_KEYS.FLASHLIGHT_CONE, width, height);
  gfx.destroy();
}
