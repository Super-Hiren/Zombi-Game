import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { TEXTURE_KEYS, type PropPlacement, type WorldConfig } from '@/types/game.types';

const URBAN_PROPS: PropPlacement[] = [
  // Central Crossroad Checkpoint Barriers
  { x: 940, y: 745, kind: 'barrier', angleDeg: 0 },
  { x: 1460, y: 745, kind: 'barrier', angleDeg: 0 },
  { x: 940, y: 1055, kind: 'barrier', angleDeg: 0 },
  { x: 1460, y: 1055, kind: 'barrier', angleDeg: 0 },

  // NW Ruined Commercial Block (sidewalk + damaged building walls + parked sedan)
  { x: 340, y: 220, kind: 'building_wall', angleDeg: 0 },
  { x: 520, y: 220, kind: 'building_wall', angleDeg: 0 },
  { x: 240, y: 390, kind: 'building_wall', angleDeg: 90 },
  { x: 740, y: 510, kind: 'car_sedan', angleDeg: 0 },
  { x: 650, y: 280, kind: 'crate', angleDeg: 8 },
  { x: 460, y: 560, kind: 'barrel', angleDeg: 0 },
  { x: 498, y: 576, kind: 'barrel', angleDeg: 0 },

  // NE Military Quarantine Checkpoint (armored SUV, barriers, crates)
  { x: 1640, y: 250, kind: 'building_wall', angleDeg: 0 },
  { x: 1860, y: 520, kind: 'car_tactical', angleDeg: 0 },
  { x: 1580, y: 440, kind: 'barrier', angleDeg: 90 },
  { x: 2020, y: 310, kind: 'crate', angleDeg: -10 },
  { x: 2090, y: 310, kind: 'crate', angleDeg: 4 },
  { x: 1710, y: 630, kind: 'barrel', angleDeg: 0 },

  // SW Industrial Cargo Yard (crate stacks, barrels, yard barriers)
  { x: 350, y: 1260, kind: 'crate', angleDeg: 0 },
  { x: 418, y: 1260, kind: 'crate', angleDeg: 6 },
  { x: 350, y: 1328, kind: 'crate', angleDeg: -4 },
  { x: 700, y: 1340, kind: 'car_tactical', angleDeg: 0 },
  { x: 520, y: 1520, kind: 'barrier', angleDeg: 0 },
  { x: 640, y: 1520, kind: 'barrier', angleDeg: 0 },
  { x: 820, y: 1220, kind: 'barrel', angleDeg: 0 },
  { x: 855, y: 1244, kind: 'barrel', angleDeg: 0 },

  // SE Overrun Highway (abandoned car wrecks + roadblocks)
  { x: 1620, y: 1240, kind: 'car_sedan', angleDeg: 0 },
  { x: 1940, y: 1260, kind: 'car_sedan', angleDeg: 90 },
  { x: 1520, y: 1520, kind: 'barrier', angleDeg: 0 },
  { x: 1780, y: 1460, kind: 'barrel', angleDeg: 0 },
  { x: 2140, y: 1180, kind: 'building_wall', angleDeg: 90 },

  // N/S road chokepoint cover
  { x: 1200, y: 520, kind: 'crate', angleDeg: 5 },
  { x: 1200, y: 1280, kind: 'crate', angleDeg: -8 },
];

const STREET_LIGHT_SPOTS: ReadonlyArray<{ x: number; y: number; angleDeg: number }> = [
  { x: 1045, y: 745, angleDeg: 45 },
  { x: 1355, y: 745, angleDeg: 135 },
  { x: 1045, y: 1055, angleDeg: -45 },
  { x: 1355, y: 1055, angleDeg: -135 },
  { x: 640, y: 750, angleDeg: 90 },
  { x: 1760, y: 1050, angleDeg: -90 },
];

/**
 * Builds the multi-zone post-apocalyptic Sector 04 urban map, distinct district pads,
 * weathered road markings, environmental storytelling decals, street lights,
 * quarantine perimeter bounds, and solid tactical cover props.
 */
export class WorldMapSystem {
  public readonly staticProps: Phaser.Physics.Arcade.StaticGroup;
  public readonly streetLightPositions: ReadonlyArray<{ x: number; y: number }> =
    STREET_LIGHT_SPOTS;

  constructor(scene: Phaser.Scene, world: WorldConfig) {
    this.staticProps = scene.physics.add.staticGroup();
    this.buildGroundZones(scene, world);
    this.buildRoadMarkings(scene, world);
    this.buildEnvironmentalDetails(scene, world);
    this.buildPerimeterBoundary(scene, world);
    this.buildUrbanProps(scene);
    this.buildStreetLights(scene);
  }

  private buildGroundZones(scene: Phaser.Scene, world: WorldConfig): void {
    // Base weathered urban asphalt across the entire sector
    scene.add
      .tileSprite(0, 0, world.width, world.height, TEXTURE_KEYS.GROUND_ASPHALT)
      .setOrigin(0, 0)
      .setDepth(0);

    // Distinct concrete district slabs (NW Commercial, NE Quarantine Pad, SW Cargo Yard)
    const zones = [
      { x: 48, y: 48, w: 990, h: 690, tint: 0xd0d7e0 },
      { x: 1362, y: 48, w: 990, h: 690, tint: 0xc5d0c4 },
      { x: 48, y: 1062, w: 990, h: 690, tint: 0xc9c2b8 },
    ];

    const curbGfx = scene.add.graphics().setDepth(1);
    for (const z of zones) {
      scene.add
        .tileSprite(z.x, z.y, z.w, z.h, TEXTURE_KEYS.GROUND_CONCRETE)
        .setOrigin(0, 0)
        .setTint(z.tint)
        .setAlpha(0.76)
        .setDepth(0.5);

      // Raised sidewalk curb border
      curbGfx.lineStyle(6, 0x20262e, 0.9);
      curbGfx.strokeRect(z.x, z.y, z.w, z.h);
      curbGfx.lineStyle(2, 0x454f5d, 0.55);
      curbGfx.strokeRect(z.x + 3, z.y + 3, z.w - 6, z.h - 6);
    }
  }

  private buildRoadMarkings(scene: Phaser.Scene, world: WorldConfig): void {
    const cx = world.width / 2;
    const cy = world.height / 2;
    const roadWidth = 260;

    const gfx = scene.add.graphics().setDepth(1.2);

    // Darker worn asphalt crossroad strips
    gfx.fillStyle(0x10141a, 0.72);
    gfx.fillRect(0, cy - roadWidth / 2, world.width, roadWidth);
    gfx.fillRect(cx - roadWidth / 2, 0, roadWidth, world.height);

    // Subtle tire wear tracks along lanes
    gfx.fillStyle(0x0b0e12, 0.35);
    gfx.fillRect(0, cy - 66, world.width, 18);
    gfx.fillRect(0, cy + 48, world.width, 18);
    gfx.fillRect(cx - 66, 0, 18, world.height);
    gfx.fillRect(cx + 48, 0, 18, world.height);

    // Faded yellow center lane dashes
    gfx.fillStyle(THEME.colors.roadStripe, 0.62);
    for (let x = 80; x < world.width - 80; x += 88) {
      if (Math.abs(x - cx) > roadWidth / 2 + 28) {
        gfx.fillRect(x, cy - 3, 44, 6);
      }
    }
    for (let y = 80; y < world.height - 80; y += 88) {
      if (Math.abs(y - cy) > roadWidth / 2 + 28) {
        gfx.fillRect(cx - 3, y, 6, 44);
      }
    }

    // Pedestrian crosswalk stripes at the 4 intersection approaches
    gfx.fillStyle(0x9aa4b2, 0.28);
    const crossOffsets = [-110, -78, -46, -14, 18, 50, 82];
    for (const offset of crossOffsets) {
      // West & East crosswalks
      gfx.fillRect(cx - roadWidth / 2 - 36, cy + offset, 26, 16);
      gfx.fillRect(cx + roadWidth / 2 + 10, cy + offset, 26, 16);
      // North & South crosswalks
      gfx.fillRect(cx + offset, cy - roadWidth / 2 - 36, 16, 26);
      gfx.fillRect(cx + offset, cy + roadWidth / 2 + 10, 16, 26);
    }

    // Central safe-zone evacuation circle marker
    gfx.lineStyle(3, THEME.colors.hazardYellow, 0.36);
    gfx.strokeCircle(cx, cy, 112);
    gfx.lineStyle(1.5, THEME.colors.steelBorder, 0.55);
    gfx.strokeCircle(cx, cy, 158);

    // NE Quarantine Helipad / Triage Pad stencil
    const padX = 1860;
    const padY = 320;
    gfx.lineStyle(3, THEME.colors.hazardYellow, 0.34);
    gfx.strokeCircle(padX, padY, 92);
    gfx.lineStyle(2, 0x8b949e, 0.25);
    gfx.strokeCircle(padX, padY, 116);
    gfx.fillStyle(THEME.colors.hazardYellow, 0.26);
    gfx.fillRect(padX - 28, padY - 34, 12, 68);
    gfx.fillRect(padX + 16, padY - 34, 12, 68);
    gfx.fillRect(padX - 28, padY - 6, 56, 12);

    scene.add
      .text(cx, cy + 134, 'SECTOR 04 // EVACUATION CROSSROAD', {
        fontFamily: THEME.fonts.mono,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#6e7681',
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(1.3);

    scene.add
      .text(padX, padY + 132, 'TRIAGE ZONE // QUARANTINE', {
        fontFamily: THEME.fonts.mono,
        fontSize: '11px',
        color: '#6e7681',
        letterSpacing: 1.5,
      })
      .setOrigin(0.5)
      .setDepth(1.3);
  }

  private buildEnvironmentalDetails(scene: Phaser.Scene, _world: WorldConfig): void {
    const gfx = scene.add.graphics().setDepth(1.6);

    // Potholes on roadways
    const potholes = [
      { x: 410, y: 860, r: 22 },
      { x: 820, y: 950, r: 18 },
      { x: 1580, y: 845, r: 24 },
      { x: 2040, y: 940, r: 19 },
      { x: 1160, y: 590, r: 17 },
      { x: 1245, y: 1210, r: 21 },
      { x: 1740, y: 1380, r: 26 },
    ];
    for (const p of potholes) {
      gfx.fillStyle(0x28303b, 0.6);
      gfx.fillEllipse(p.x, p.y, p.r * 2.2, p.r * 1.6);
      gfx.fillStyle(0x0b0e13, 0.85);
      gfx.fillEllipse(p.x + 1, p.y + 1, p.r * 1.7, p.r * 1.2);
    }

    // Dried blood stains & outbreak story marks
    const bloodSpots = [
      { x: 1120, y: 810, r: 14 },
      { x: 1310, y: 970, r: 18 },
      { x: 1650, y: 1280, r: 20 },
      { x: 760, y: 550, r: 16 },
      { x: 1820, y: 560, r: 15 },
      { x: 550, y: 1470, r: 17 },
    ];
    for (const b of bloodSpots) {
      gfx.fillStyle(0x4b1111, 0.55);
      gfx.fillEllipse(b.x, b.y, b.r * 1.8, b.r * 1.3);
      gfx.fillStyle(0x310909, 0.65);
      gfx.fillCircle(b.x + 6, b.y - 4, b.r * 0.55);
    }

    // Scattered trash, rubble & broken glass flecks
    for (let i = 0; i < 65; i += 1) {
      const px = 110 + ((i * 313 + 71) % 2180);
      const py = 110 + ((i * 229 + 43) % 1580);
      const isPaper = i % 3 === 0;
      gfx.fillStyle(isPaper ? 0x707884 : 0x222831, isPaper ? 0.28 : 0.65);
      gfx.fillRect(px, py, (i % 5) + 4, (i % 4) + 3);
    }
  }

  private buildPerimeterBoundary(scene: Phaser.Scene, world: WorldConfig): void {
    const t = world.perimeterThickness;
    const gfx = scene.add.graphics().setDepth(2.2);

    gfx.lineStyle(t, 0x161210, 0.96);
    gfx.strokeRect(t / 2, t / 2, world.width - t, world.height - t);

    gfx.lineStyle(3, THEME.colors.dangerRed, 0.85);
    gfx.strokeRect(t, t, world.width - t * 2, world.height - t * 2);

    const corners = [
      { x: t + 14, y: t + 14 },
      { x: world.width - t - 14, y: t + 14 },
      { x: t + 14, y: world.height - t - 14 },
      { x: world.width - t - 14, y: world.height - t - 14 },
    ];

    gfx.fillStyle(THEME.colors.hazardYellow, 0.85);
    for (const corner of corners) {
      gfx.fillCircle(corner.x, corner.y, 6);
    }
  }

  private buildUrbanProps(_scene: Phaser.Scene): void {
    for (const spec of URBAN_PROPS) {
      const texture = this.resolvePropTexture(spec.kind);
      const prop = this.staticProps.create(spec.x, spec.y, texture) as Phaser.Physics.Arcade.Image;
      prop.setDepth(5);
      if (spec.angleDeg) {
        prop.setAngle(spec.angleDeg);
      }
      prop.refreshBody();

      // Match static physics AABB when a wide prop is rotated 90 degrees
      if (spec.angleDeg && Math.abs(Math.abs(spec.angleDeg) - 90) < 5) {
        const body = prop.body as Phaser.Physics.Arcade.StaticBody;
        body.setSize(prop.height, prop.width);
      }
    }
  }

  private buildStreetLights(scene: Phaser.Scene): void {
    for (const spot of STREET_LIGHT_SPOTS) {
      scene.add
        .image(spot.x, spot.y, TEXTURE_KEYS.LIGHT_POOL)
        .setDepth(2.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.55);

      scene.add
        .image(spot.x, spot.y, TEXTURE_KEYS.STREET_LIGHT)
        .setAngle(spot.angleDeg)
        .setDepth(16);
    }
  }

  private resolvePropTexture(kind: PropPlacement['kind']): string {
    switch (kind) {
      case 'crate':
        return TEXTURE_KEYS.CRATE_PROP;
      case 'barrier':
        return TEXTURE_KEYS.BARRIER_PROP;
      case 'car_sedan':
        return TEXTURE_KEYS.CAR_SEDAN_WRECK;
      case 'car_tactical':
        return TEXTURE_KEYS.CAR_TACTICAL_WRECK;
      case 'building_wall':
        return TEXTURE_KEYS.BUILDING_WALL;
      case 'barrel':
        return TEXTURE_KEYS.DEBRIS_BARREL;
    }
  }
}
