import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { TEXTURE_KEYS } from '@/types/game.types';

/**
 * Generates high-detail procedural textures so the game renders a gritty
 * post-apocalyptic urban environment with smooth lighting and zero external assets.
 */
export function generateProceduralTextures(scene: Phaser.Scene): void {
  createGroundAsphaltTexture(scene);
  createGroundConcreteTexture(scene);
  createSurvivorTexture(scene);
  createZombieTexture(scene);
  createCrateTexture(scene);
  createBarrierTexture(scene);
  createCarSedanWreckTexture(scene);
  createCarTacticalWreckTexture(scene);
  createBuildingWallTexture(scene);
  createDebrisBarrelTexture(scene);
  createStreetLightTexture(scene);
  createFlashlightConeTexture(scene);
  createLightAuraTexture(scene);
  createLightPoolTexture(scene);
  createBulletTracerTexture(scene);
  createMuzzleFlashTexture(scene);
  createParticleDotTexture(scene);
  createWeaponTextures(scene);
  createLootTextures(scene);
  createLootContainerTextures(scene);
}

function createGroundAsphaltTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.GROUND_ASPHALT)) {
    return;
  }

  const size = 256;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(THEME.colors.asphaltBase, 1);
  gfx.fillRect(0, 0, size, size);

  // Subtle weathered patches for organic tarmac variation
  gfx.fillStyle(0x141920, 0.45);
  gfx.fillEllipse(68, 74, 72, 46);
  gfx.fillEllipse(196, 188, 88, 54);
  gfx.fillStyle(0x202731, 0.35);
  gfx.fillEllipse(174, 62, 64, 38);
  gfx.fillEllipse(56, 204, 58, 42);

  // Aggregate mineral specks (deterministic so tiling stays seamless)
  for (let i = 0; i < 140; i += 1) {
    const px = (i * 73 + 19) % size;
    const py = (i * 137 + 41) % size;
    const isLight = i % 3 === 0;
    gfx.fillStyle(isLight ? 0x2c3542 : 0x10141a, isLight ? 0.38 : 0.55);
    gfx.fillRect(px, py, (i % 2) + 1, (i % 2) + 1);
  }

  // Surface cracks
  gfx.lineStyle(1.2, 0x0b0e13, 0.72);
  gfx.beginPath();
  gfx.moveTo(24, 42);
  gfx.lineTo(52, 58);
  gfx.lineTo(66, 84);
  gfx.lineTo(82, 92);
  gfx.moveTo(154, 148);
  gfx.lineTo(178, 168);
  gfx.lineTo(196, 160);
  gfx.lineTo(216, 182);
  gfx.moveTo(118, 28);
  gfx.lineTo(132, 48);
  gfx.strokePath();

  // Faint secondary hairline branches
  gfx.lineStyle(1, 0x0e1218, 0.45);
  gfx.beginPath();
  gfx.moveTo(52, 58);
  gfx.lineTo(44, 76);
  gfx.moveTo(178, 168);
  gfx.lineTo(172, 192);
  gfx.strokePath();

  gfx.generateTexture(TEXTURE_KEYS.GROUND_ASPHALT, size, size);
  gfx.destroy();
}

function createGroundConcreteTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.GROUND_CONCRETE)) {
    return;
  }

  const size = 128;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(THEME.colors.concreteBase, 1);
  gfx.fillRect(0, 0, size, size);

  // Subtle weathered concrete blotches
  gfx.fillStyle(0x232830, 0.45);
  gfx.fillCircle(32, 40, 18);
  gfx.fillCircle(96, 88, 22);

  // Concrete slab expansion joints
  gfx.lineStyle(1.5, THEME.colors.concreteCrack, 0.85);
  gfx.strokeRect(0, 0, size, size);
  gfx.lineBetween(size / 2, 0, size / 2, size);
  gfx.lineBetween(0, size / 2, size, size / 2);

  // Edge highlight on slab bevel
  gfx.lineStyle(1, 0x3b434f, 0.35);
  gfx.lineBetween(2, 2, size / 2 - 2, 2);
  gfx.lineBetween(size / 2 + 2, 2, size - 2, 2);
  gfx.lineBetween(2, size / 2 + 2, size / 2 - 2, size / 2 + 2);

  // Pitting & cracks
  gfx.lineStyle(1, 0x15191f, 0.65);
  gfx.beginPath();
  gfx.moveTo(16, 18);
  gfx.lineTo(30, 28);
  gfx.lineTo(28, 42);
  gfx.moveTo(82, 78);
  gfx.lineTo(98, 94);
  gfx.strokePath();

  gfx.generateTexture(TEXTURE_KEYS.GROUND_CONCRETE, size, size);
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

  // Soft layered contact shadow
  gfx.fillStyle(0x000000, 0.24);
  gfx.fillCircle(cx - 2, cy + 3, 24);
  gfx.fillStyle(0x000000, 0.36);
  gfx.fillCircle(cx - 1, cy + 2, 19);

  // Tactical backpack + rolled sleeping mat/pouch (-X = back)
  gfx.fillStyle(0x1b222b, 1);
  gfx.fillRoundedRect(cx - 21, cy - 12, 11, 24, 4);
  gfx.fillStyle(0x2d3744, 1);
  gfx.fillRoundedRect(cx - 19, cy - 9, 7, 18, 3);
  gfx.lineStyle(1.5, 0x0b0e13, 1);
  gfx.strokeRoundedRect(cx - 21, cy - 12, 11, 24, 4);

  // Shoulder pads & armored torso
  gfx.fillStyle(THEME.colors.survivorSuit, 1);
  gfx.fillEllipse(cx - 1, cy, 24, 35);
  gfx.lineStyle(2, 0x0e1319, 1);
  gfx.strokeEllipse(cx - 1, cy, 24, 35);

  // Tactical plate carrier vest + shoulder straps
  gfx.fillStyle(THEME.colors.survivorVest, 1);
  gfx.fillRoundedRect(cx - 8, cy - 12, 15, 24, 5);
  gfx.fillStyle(0x313d4b, 1);
  gfx.fillRect(cx - 6, cy - 11, 11, 4);
  gfx.fillRect(cx - 6, cy + 7, 11, 4);

  // Articulated arms in weapon-ready stance (+X = forward)
  gfx.fillStyle(THEME.colors.survivorSuit, 1);
  gfx.fillRoundedRect(cx + 2, cy - 17, 12, 8, 4);
  gfx.fillRoundedRect(cx + 2, cy + 9, 12, 8, 4);
  gfx.lineStyle(1.2, 0x10161d, 1);
  gfx.strokeRoundedRect(cx + 2, cy - 17, 12, 8, 4);
  gfx.strokeRoundedRect(cx + 2, cy + 9, 12, 8, 4);

  // Gloved hands
  gfx.fillStyle(0x1f262e, 1);
  gfx.fillCircle(cx + 13, cy - 12, 4);
  gfx.fillCircle(cx + 13, cy + 12, 4);

  // Tactical helmet + rim highlight
  gfx.fillStyle(THEME.colors.survivorHelmet, 1);
  gfx.fillCircle(cx + 1, cy, 12);
  gfx.fillStyle(0x637860, 0.55);
  gfx.fillCircle(cx - 1, cy - 2, 8);
  gfx.lineStyle(2, 0x111611, 1);
  gfx.strokeCircle(cx + 1, cy, 12);

  // Tactical visor / headlamp emitter facing +X
  gfx.fillStyle(0x121820, 1);
  gfx.fillRoundedRect(cx + 8, cy - 6, 5, 12, 2);
  gfx.fillStyle(THEME.colors.visorGlow, 0.96);
  gfx.fillRoundedRect(cx + 9.5, cy - 4.5, 3.5, 9, 1.5);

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

  // Soft contact shadow
  gfx.fillStyle(0x000000, 0.25);
  gfx.fillCircle(cx - 2, cy + 3, 23);
  gfx.fillStyle(0x000000, 0.4);
  gfx.fillCircle(cx - 1, cy + 2, 18);

  // Outstretched asymmetric arms reaching forward (+X)
  gfx.fillStyle(THEME.colors.zombieClothes, 1);
  gfx.fillRoundedRect(cx + 1, cy - 18, 17, 7, 3);
  gfx.fillRoundedRect(cx + 2, cy + 10, 18, 7, 3);
  gfx.lineStyle(1.2, 0x10140f, 1);
  gfx.strokeRoundedRect(cx + 1, cy - 18, 17, 7, 3);
  gfx.strokeRoundedRect(cx + 2, cy + 10, 18, 7, 3);

  // Necrotic clawed hands
  gfx.fillStyle(THEME.colors.zombieSkin, 1);
  gfx.fillCircle(cx + 19, cy - 14.5, 4);
  gfx.fillCircle(cx + 20, cy + 13.5, 4);
  gfx.fillStyle(THEME.colors.zombieWound, 0.8);
  gfx.fillCircle(cx + 21, cy + 13.5, 2);

  // Hunched tattered torso
  gfx.fillStyle(THEME.colors.zombieClothes, 1);
  gfx.fillEllipse(cx - 2, cy, 25, 33);
  gfx.lineStyle(2, 0x0e110d, 1);
  gfx.strokeEllipse(cx - 2, cy, 25, 33);

  // Torn jacket & bloodied chest wound
  gfx.fillStyle(THEME.colors.zombieArmorTear, 1);
  gfx.fillEllipse(cx - 5, cy - 3, 13, 17);
  gfx.fillStyle(THEME.colors.zombieWound, 0.9);
  gfx.fillCircle(cx + 3, cy + 6, 4.5);
  gfx.fillStyle(0x521212, 0.85);
  gfx.fillCircle(cx - 2, cy + 8, 3);

  // Decayed tilted head
  gfx.fillStyle(THEME.colors.zombieSkin, 1);
  gfx.fillCircle(cx + 3, cy, 11);
  gfx.fillStyle(0x5d6e53, 0.65);
  gfx.fillCircle(cx + 1, cy - 2, 7.5);
  gfx.lineStyle(2, 0x151a13, 1);
  gfx.strokeCircle(cx + 3, cy, 11);

  // Sunken dark eye sockets with faint infected amber/red glint
  gfx.fillStyle(0x140b0b, 0.95);
  gfx.fillCircle(cx + 9, cy - 3.8, 2.5);
  gfx.fillCircle(cx + 9, cy + 3.8, 2.5);
  gfx.fillStyle(0xe04f4f, 0.9);
  gfx.fillCircle(cx + 9.5, cy - 3.8, 1.3);
  gfx.fillCircle(cx + 9.5, cy + 3.8, 1.3);

  gfx.generateTexture(TEXTURE_KEYS.ZOMBIE_WALKER, size, size);
  gfx.destroy();
}

function createCrateTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.CRATE_PROP)) {
    return;
  }

  const size = 64;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(0x000000, 0.42);
  gfx.fillRoundedRect(5, 7, size - 6, size - 6, 4);

  gfx.fillStyle(THEME.colors.crateBody, 1);
  gfx.fillRoundedRect(2, 2, size - 6, size - 6, 4);

  // Plank grooves
  gfx.lineStyle(1, 0x2c231b, 0.8);
  gfx.lineBetween(6, 20, size - 8, 20);
  gfx.lineBetween(6, 36, size - 8, 36);

  // Reinforced cross-bracing
  gfx.lineStyle(3, THEME.colors.crateTrim, 1);
  gfx.strokeRect(7, 7, size - 16, size - 16);
  gfx.lineBetween(7, 7, size - 9, size - 9);
  gfx.lineBetween(size - 9, 7, 7, size - 9);

  // Corner metal brackets
  gfx.fillStyle(0x2c323a, 1);
  gfx.fillRect(3, 3, 7, 7);
  gfx.fillRect(size - 12, 3, 7, 7);
  gfx.fillRect(3, size - 12, 7, 7);
  gfx.fillRect(size - 12, size - 12, 7, 7);

  gfx.lineStyle(2, 0x16120e, 1);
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

  gfx.fillStyle(0x000000, 0.45);
  gfx.fillRoundedRect(3, 6, width - 4, height - 4, 5);

  // Concrete jersey barrier body
  gfx.fillStyle(THEME.colors.barrierBody, 1);
  gfx.fillRoundedRect(1, 1, width - 4, height - 6, 5);

  // Top bevel highlight
  gfx.fillStyle(0x566170, 0.65);
  gfx.fillRoundedRect(4, 3, width - 10, 6, 2);

  // Weathered hazard stripes
  gfx.fillStyle(THEME.colors.barrierStripe, 0.9);
  for (let x = 10; x < width - 18; x += 22) {
    gfx.fillRect(x, 8, 10, height - 16);
  }

  gfx.lineStyle(2, 0x14181e, 1);
  gfx.strokeRoundedRect(1, 1, width - 4, height - 6, 5);

  gfx.generateTexture(TEXTURE_KEYS.BARRIER_PROP, width, height);
  gfx.destroy();
}

function createCarSedanWreckTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.CAR_SEDAN_WRECK)) {
    return;
  }

  const w = 132;
  const h = 68;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  // Contact shadow
  gfx.fillStyle(0x000000, 0.48);
  gfx.fillRoundedRect(6, 9, w - 8, h - 10, 12);

  // Tires peeking out
  gfx.fillStyle(0x111317, 1);
  gfx.fillRoundedRect(18, 3, 20, 6, 2);
  gfx.fillRoundedRect(90, 3, 20, 6, 2);
  gfx.fillRoundedRect(18, h - 12, 20, 6, 2);
  gfx.fillRoundedRect(90, h - 12, 20, 6, 2);

  // Rusted/faded sedan chassis
  gfx.fillStyle(0x3a434d, 1);
  gfx.fillRoundedRect(4, 6, w - 10, h - 14, 11);

  // Rust & scorch patches on hood/trunk
  gfx.fillStyle(0x4d3428, 0.72);
  gfx.fillEllipse(24, h / 2 - 2, 24, 32);
  gfx.fillEllipse(104, h / 2 + 4, 20, 26);

  // Shattered front & rear windshields
  gfx.fillStyle(0x182028, 1);
  gfx.fillRoundedRect(32, 12, 16, h - 26, 3);
  gfx.fillRoundedRect(82, 13, 13, h - 28, 3);

  // Crack lines in glass
  gfx.lineStyle(1, 0x5c6d7e, 0.65);
  gfx.lineBetween(34, 18, 45, 29);
  gfx.lineBetween(45, 22, 35, 38);

  // Cabin roof
  gfx.fillStyle(0x46515d, 1);
  gfx.fillRoundedRect(46, 12, 38, h - 26, 5);
  gfx.lineStyle(1.5, 0x1d232a, 1);
  gfx.strokeRoundedRect(46, 12, 38, h - 26, 5);

  // Outer chassis outline
  gfx.lineStyle(2, 0x11151a, 1);
  gfx.strokeRoundedRect(4, 6, w - 10, h - 14, 11);

  gfx.generateTexture(TEXTURE_KEYS.CAR_SEDAN_WRECK, w, h);
  gfx.destroy();
}

function createCarTacticalWreckTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.CAR_TACTICAL_WRECK)) {
    return;
  }

  const w = 142;
  const h = 74;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  // Contact shadow
  gfx.fillStyle(0x000000, 0.5);
  gfx.fillRoundedRect(6, 9, w - 8, h - 10, 9);

  // Heavy tires
  gfx.fillStyle(0x0f1215, 1);
  gfx.fillRoundedRect(18, 3, 24, 7, 2);
  gfx.fillRoundedRect(96, 3, 24, 7, 2);
  gfx.fillRoundedRect(18, h - 13, 24, 7, 2);
  gfx.fillRoundedRect(96, h - 13, 24, 7, 2);

  // Olive-drab armored SUV body
  gfx.fillStyle(0x3b4435, 1);
  gfx.fillRoundedRect(4, 6, w - 10, h - 14, 8);

  // Hood vents & grime
  gfx.fillStyle(0x282e24, 1);
  gfx.fillRoundedRect(12, 18, 18, h - 38, 3);

  // Armored windshield
  gfx.fillStyle(0x161d24, 1);
  gfx.fillRoundedRect(36, 12, 14, h - 26, 2);

  // Roof + cargo rack
  gfx.fillStyle(0x46513f, 1);
  gfx.fillRoundedRect(50, 11, 66, h - 24, 4);
  gfx.lineStyle(2, 0x20251d, 1);
  gfx.strokeRect(56, 15, 52, h - 32);
  gfx.lineBetween(72, 15, 72, h - 17);
  gfx.lineBetween(90, 15, 90, h - 17);

  // Hazard stripe on rear bumper
  gfx.fillStyle(THEME.colors.hazardYellow, 0.75);
  gfx.fillRect(w - 11, 14, 4, h - 30);

  gfx.lineStyle(2, 0x121610, 1);
  gfx.strokeRoundedRect(4, 6, w - 10, h - 14, 8);

  gfx.generateTexture(TEXTURE_KEYS.CAR_TACTICAL_WRECK, w, h);
  gfx.destroy();
}

function createBuildingWallTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.BUILDING_WALL)) {
    return;
  }

  const w = 164;
  const h = 44;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  // Shadow
  gfx.fillStyle(0x000000, 0.5);
  gfx.fillRect(4, 7, w - 4, h - 4);

  // Reinforced concrete wall
  gfx.fillStyle(0x2f3640, 1);
  gfx.fillRect(1, 1, w - 5, h - 7);

  // Top parapet cap & weathered cracks
  gfx.fillStyle(0x3f4854, 1);
  gfx.fillRect(4, 4, w - 11, h - 13);

  gfx.lineStyle(1.5, 0x1a1f26, 0.85);
  gfx.lineBetween(34, 4, 42, 20);
  gfx.lineBetween(112, 8, 102, 28);

  // Exposed rebar tips on damaged end
  gfx.lineStyle(2, 0x5c4033, 1);
  gfx.lineBetween(w - 5, 12, w - 1, 10);
  gfx.lineBetween(w - 5, 24, w - 1, 26);

  gfx.lineStyle(2, 0x11151b, 1);
  gfx.strokeRect(1, 1, w - 5, h - 7);

  gfx.generateTexture(TEXTURE_KEYS.BUILDING_WALL, w, h);
  gfx.destroy();
}

function createDebrisBarrelTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.DEBRIS_BARREL)) {
    return;
  }

  const size = 38;
  const cx = size / 2;
  const cy = size / 2;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(0x000000, 0.45);
  gfx.fillCircle(cx + 2, cy + 3, 15);

  gfx.fillStyle(0x5c2b23, 1);
  gfx.fillCircle(cx, cy, 14);
  gfx.lineStyle(2, 0x1b110f, 1);
  gfx.strokeCircle(cx, cy, 14);

  gfx.fillStyle(0x733a2e, 0.8);
  gfx.fillCircle(cx - 2, cy - 2, 10);
  gfx.lineStyle(1.5, 0x261714, 0.9);
  gfx.strokeCircle(cx, cy, 9);

  // Bung cap
  gfx.fillStyle(0x2a2f36, 1);
  gfx.fillCircle(cx + 4, cy - 3, 2.5);

  gfx.generateTexture(TEXTURE_KEYS.DEBRIS_BARREL, size, size);
  gfx.destroy();
}

function createStreetLightTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.STREET_LIGHT)) {
    return;
  }

  const size = 48;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(0x000000, 0.45);
  gfx.fillCircle(12, 26, 7);

  // Base pole
  gfx.fillStyle(0x2b323b, 1);
  gfx.fillCircle(10, 24, 6);
  gfx.lineStyle(1.5, 0x11151a, 1);
  gfx.strokeCircle(10, 24, 6);

  // Extended arm & lamp head
  gfx.lineStyle(4, 0x3b4450, 1);
  gfx.lineBetween(10, 24, 34, 24);
  gfx.fillStyle(0x1f252d, 1);
  gfx.fillRoundedRect(29, 17, 14, 14, 4);
  gfx.fillStyle(0xffd27d, 0.85);
  gfx.fillRoundedRect(32, 20, 8, 8, 2);

  gfx.generateTexture(TEXTURE_KEYS.STREET_LIGHT, size, size);
  gfx.destroy();
}

function createFlashlightConeTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.FLASHLIGHT_CONE)) {
    return;
  }

  const width = 360;
  const height = 240;
  const canvasTex = scene.textures.createCanvas(TEXTURE_KEYS.FLASHLIGHT_CONE, width, height);
  if (!canvasTex) {
    return;
  }

  const ctx = canvasTex.context;
  const cy = height / 2;

  // Smooth radially-feathered flashlight cone using Canvas2D clip + radial gradient
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(width, 10);
  ctx.quadraticCurveTo(width + 12, cy, width, height - 10);
  ctx.closePath();
  ctx.clip();

  const grad = ctx.createRadialGradient(0, cy, 8, 0, cy, width);
  grad.addColorStop(0, 'rgba(235, 246, 255, 0.98)');
  grad.addColorStop(0.28, 'rgba(218, 238, 255, 0.82)');
  grad.addColorStop(0.65, 'rgba(190, 224, 255, 0.36)');
  grad.addColorStop(1, 'rgba(170, 210, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Soft vertical edge feathering so cone edges never look razor-sharp
  ctx.globalCompositeOperation = 'destination-in';
  const edgeGrad = ctx.createLinearGradient(0, 0, 0, height);
  edgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  edgeGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.92)');
  edgeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  edgeGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.92)');
  edgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  canvasTex.refresh();
}

function createLightAuraTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.LIGHT_AURA)) {
    return;
  }

  const size = 280;
  const canvasTex = scene.textures.createCanvas(TEXTURE_KEYS.LIGHT_AURA, size, size);
  if (!canvasTex) {
    return;
  }

  const ctx = canvasTex.context;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 12, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(0.8, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  canvasTex.refresh();
}

function createLightPoolTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.LIGHT_POOL)) {
    return;
  }

  const size = 240;
  const canvasTex = scene.textures.createCanvas(TEXTURE_KEYS.LIGHT_POOL, size, size);
  if (!canvasTex) {
    return;
  }

  const ctx = canvasTex.context;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 8, half, half, half);
  grad.addColorStop(0, 'rgba(255, 212, 138, 0.42)');
  grad.addColorStop(0.45, 'rgba(255, 190, 105, 0.18)');
  grad.addColorStop(1, 'rgba(255, 175, 80, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  canvasTex.refresh();
}

function createBulletTracerTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.BULLET_TRACER)) {
    return;
  }

  const width = 24;
  const height = 8;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(0xffffff, 0.35);
  gfx.fillRoundedRect(0, 1, width - 2, height - 2, 3);

  gfx.fillStyle(0xffffff, 1);
  gfx.fillRoundedRect(6, 2, width - 6, height - 4, 2);

  gfx.generateTexture(TEXTURE_KEYS.BULLET_TRACER, width, height);
  gfx.destroy();
}

function createMuzzleFlashTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.MUZZLE_FLASH)) {
    return;
  }

  const size = 44;
  const cy = size / 2;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);

  gfx.fillStyle(THEME.colors.muzzleFlash, 0.45);
  gfx.fillTriangle(2, cy, 40, cy - 14, 40, cy + 14);
  gfx.fillTriangle(2, cy, 24, cy - 17, 24, cy + 17);

  gfx.fillStyle(0xfff6dc, 0.94);
  gfx.fillTriangle(2, cy, 30, cy - 6, 30, cy + 6);
  gfx.fillCircle(6, cy, 5);

  gfx.generateTexture(TEXTURE_KEYS.MUZZLE_FLASH, size, size);
  gfx.destroy();
}

function createParticleDotTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.PARTICLE_DOT)) {
    return;
  }

  const size = 10;
  const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
  gfx.fillStyle(0xffffff, 1);
  gfx.fillCircle(size / 2, size / 2, 4);
  gfx.generateTexture(TEXTURE_KEYS.PARTICLE_DOT, size, size);
  gfx.destroy();
}

function createWeaponTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TEXTURE_KEYS.WEAPON_PISTOL)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x1f252d, 1);
    gfx.fillRoundedRect(0, 3, 14, 4, 1);
    gfx.fillStyle(0x4b5664, 1);
    gfx.fillRect(3, 3.5, 9, 2);
    gfx.lineStyle(1, 0x0b0e12, 1);
    gfx.strokeRoundedRect(0, 3, 14, 4, 1);
    gfx.generateTexture(TEXTURE_KEYS.WEAPON_PISTOL, 16, 10);
    gfx.destroy();
  }

  if (!scene.textures.exists(TEXTURE_KEYS.WEAPON_SHOTGUN)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(THEME.colors.weaponWood, 1);
    gfx.fillRoundedRect(0, 2, 11, 6, 1.5);
    gfx.fillStyle(THEME.colors.weaponMetal, 1);
    gfx.fillRect(10, 3, 15, 4);
    gfx.fillStyle(0x525e6d, 1);
    gfx.fillRect(14, 3.5, 6, 3);
    gfx.lineStyle(1, 0x0b0e12, 1);
    gfx.strokeRect(0, 2, 25, 6);
    gfx.generateTexture(TEXTURE_KEYS.WEAPON_SHOTGUN, 26, 10);
    gfx.destroy();
  }

  if (!scene.textures.exists(TEXTURE_KEYS.WEAPON_RIFLE)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x1b2128, 1);
    gfx.fillRoundedRect(0, 2, 15, 6, 1.5);
    gfx.fillStyle(THEME.colors.weaponMetal, 1);
    gfx.fillRect(14, 3.5, 13, 3);
    gfx.fillStyle(0x4e5c6e, 1);
    gfx.fillRect(5, 3, 7, 4);
    gfx.fillStyle(0x11151a, 1);
    gfx.fillRect(24, 3, 3, 4);
    gfx.generateTexture(TEXTURE_KEYS.WEAPON_RIFLE, 28, 10);
    gfx.destroy();
  }
}

function createLootTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TEXTURE_KEYS.LOOT_PISTOL_AMMO)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x000000, 0.4);
    gfx.fillRoundedRect(5, 7, 22, 18, 3);
    gfx.fillStyle(0x363d2c, 1);
    gfx.fillRoundedRect(3, 4, 22, 18, 3);
    gfx.fillStyle(THEME.colors.lootPistol, 1);
    gfx.fillRect(6, 9, 16, 4);
    gfx.lineStyle(1.5, 0x11161d, 1);
    gfx.strokeRoundedRect(3, 4, 22, 18, 3);
    gfx.generateTexture(TEXTURE_KEYS.LOOT_PISTOL_AMMO, 28, 28);
    gfx.destroy();
  }

  if (!scene.textures.exists(TEXTURE_KEYS.LOOT_SHOTGUN_AMMO)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x000000, 0.4);
    gfx.fillRoundedRect(5, 7, 22, 18, 3);
    gfx.fillStyle(0x47281e, 1);
    gfx.fillRoundedRect(3, 4, 22, 18, 3);
    gfx.fillStyle(THEME.colors.lootShotgun, 1);
    gfx.fillRect(7, 7, 5, 11);
    gfx.fillRect(15, 7, 5, 11);
    gfx.lineStyle(1.5, 0x11161d, 1);
    gfx.strokeRoundedRect(3, 4, 22, 18, 3);
    gfx.generateTexture(TEXTURE_KEYS.LOOT_SHOTGUN_AMMO, 28, 28);
    gfx.destroy();
  }

  if (!scene.textures.exists(TEXTURE_KEYS.LOOT_RIFLE_AMMO)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x000000, 0.4);
    gfx.fillRoundedRect(5, 7, 22, 18, 3);
    gfx.fillStyle(0x283645, 1);
    gfx.fillRoundedRect(3, 4, 22, 18, 3);
    gfx.fillStyle(THEME.colors.lootRifle, 1);
    gfx.fillRect(6, 8, 16, 3);
    gfx.fillRect(6, 13, 16, 3);
    gfx.lineStyle(1.5, 0x0f141a, 1);
    gfx.strokeRoundedRect(3, 4, 22, 18, 3);
    gfx.generateTexture(TEXTURE_KEYS.LOOT_RIFLE_AMMO, 28, 28);
    gfx.destroy();
  }

  if (!scene.textures.exists(TEXTURE_KEYS.LOOT_MEDKIT)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x000000, 0.4);
    gfx.fillRoundedRect(4, 6, 24, 20, 4);
    gfx.fillStyle(0xd9e1e8, 1);
    gfx.fillRoundedRect(2, 3, 24, 20, 4);
    gfx.lineStyle(2, 0x1d2630, 1);
    gfx.strokeRoundedRect(2, 3, 24, 20, 4);
    gfx.fillStyle(THEME.colors.lootMedkit, 1);
    gfx.fillRect(12, 7, 4, 12);
    gfx.fillRect(8, 11, 12, 4);
    gfx.generateTexture(TEXTURE_KEYS.LOOT_MEDKIT, 30, 30);
    gfx.destroy();
  }

  if (!scene.textures.exists(TEXTURE_KEYS.LOOT_COIN)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x000000, 0.4);
    gfx.fillCircle(15, 16, 9);
    gfx.fillStyle(0xb8861c, 1);
    gfx.fillCircle(12, 14, 7);
    gfx.fillStyle(THEME.colors.lootCoin, 1);
    gfx.fillCircle(16, 12, 7);
    gfx.lineStyle(1.5, 0x5c4209, 1);
    gfx.strokeCircle(16, 12, 7);
    gfx.fillStyle(0xfff1a8, 0.85);
    gfx.fillCircle(14, 10, 2);
    gfx.generateTexture(TEXTURE_KEYS.LOOT_COIN, 28, 28);
    gfx.destroy();
  }
}

function createLootContainerTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TEXTURE_KEYS.CONTAINER_SUPPLY_CLOSED)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x000000, 0.48);
    gfx.fillRoundedRect(4, 6, 48, 36, 5);
    gfx.fillStyle(THEME.colors.containerSupply, 1);
    gfx.fillRoundedRect(2, 2, 48, 36, 5);
    gfx.lineStyle(2, 0x131814, 1);
    gfx.strokeRoundedRect(2, 2, 48, 36, 5);
    gfx.fillStyle(0x242c25, 1);
    gfx.fillRect(10, 3, 6, 34);
    gfx.fillRect(36, 3, 6, 34);
    gfx.fillStyle(THEME.colors.hazardYellow, 0.92);
    gfx.fillRect(21, 16, 10, 8);
    gfx.generateTexture(TEXTURE_KEYS.CONTAINER_SUPPLY_CLOSED, 54, 44);
    gfx.destroy();
  }

  if (!scene.textures.exists(TEXTURE_KEYS.CONTAINER_SUPPLY_OPEN)) {
    const gfx = scene.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0x000000, 0.34);
    gfx.fillRoundedRect(4, 6, 48, 36, 5);
    gfx.fillStyle(0x232824, 1);
    gfx.fillRoundedRect(2, 2, 48, 36, 5);
    gfx.fillStyle(0x111412, 1);
    gfx.fillRoundedRect(7, 7, 38, 26, 3);
    gfx.lineStyle(2, 0x38413a, 0.85);
    gfx.strokeRoundedRect(2, 2, 48, 36, 5);
    gfx.generateTexture(TEXTURE_KEYS.CONTAINER_SUPPLY_OPEN, 54, 44);
    gfx.destroy();
  }
}
