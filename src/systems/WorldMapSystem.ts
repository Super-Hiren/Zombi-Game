import Phaser from 'phaser';
import { THEME } from '@/config/theme';
import { TEXTURE_KEYS, type PropPlacement, type WorldConfig } from '@/types/game.types';

const TEMPORARY_PROPS: PropPlacement[] = [
  { x: 920, y: 740, kind: 'barrier', angleDeg: 0 },
  { x: 1480, y: 740, kind: 'barrier', angleDeg: 0 },
  { x: 920, y: 1080, kind: 'barrier', angleDeg: 0 },
  { x: 1480, y: 1080, kind: 'barrier', angleDeg: 0 },
  { x: 760, y: 900, kind: 'crate', angleDeg: 12 },
  { x: 1640, y: 900, kind: 'crate', angleDeg: -8 },
  { x: 1200, y: 560, kind: 'crate', angleDeg: 4 },
  { x: 1200, y: 1240, kind: 'crate', angleDeg: -14 },
  { x: 520, y: 420, kind: 'barrier', angleDeg: 90 },
  { x: 1880, y: 420, kind: 'barrier', angleDeg: 90 },
  { x: 520, y: 1380, kind: 'barrier', angleDeg: 90 },
  { x: 1880, y: 1380, kind: 'barrier', angleDeg: 90 },
];

/**
 * Builds the temporary top-down outbreak sector map, road markings,
 * quarantine perimeter bounds, and static placeholder props.
 */
export class WorldMapSystem {
  public readonly staticProps: Phaser.Physics.Arcade.StaticGroup;

  constructor(scene: Phaser.Scene, world: WorldConfig) {
    this.staticProps = scene.physics.add.staticGroup();
    this.buildGround(scene, world);
    this.buildRoadMarkings(scene, world);
    this.buildPerimeterBoundary(scene, world);
    this.buildTemporaryProps(scene);
  }

  private buildGround(scene: Phaser.Scene, world: WorldConfig): void {
    scene.add
      .tileSprite(0, 0, world.width, world.height, TEXTURE_KEYS.GROUND_ASPHALT)
      .setOrigin(0, 0)
      .setDepth(0);
  }

  private buildRoadMarkings(scene: Phaser.Scene, world: WorldConfig): void {
    const cx = world.width / 2;
    const cy = world.height / 2;
    const roadWidth = 260;

    const gfx = scene.add.graphics().setDepth(1);

    // Darker asphalt crossroad strips
    gfx.fillStyle(0x11151b, 0.85);
    gfx.fillRect(0, cy - roadWidth / 2, world.width, roadWidth);
    gfx.fillRect(cx - roadWidth / 2, 0, roadWidth, world.height);

    // Faded yellow center lane dashes
    gfx.fillStyle(THEME.colors.roadStripe, 0.55);
    for (let x = 80; x < world.width - 80; x += 90) {
      if (Math.abs(x - cx) > roadWidth / 2) {
        gfx.fillRect(x, cy - 3, 46, 6);
      }
    }
    for (let y = 80; y < world.height - 80; y += 90) {
      if (Math.abs(y - cy) > roadWidth / 2) {
        gfx.fillRect(cx - 3, y, 6, 46);
      }
    }

    // Central safe-zone evacuation circle marker
    gfx.lineStyle(3, THEME.colors.hazardYellow, 0.35);
    gfx.strokeCircle(cx, cy, 110);
    gfx.lineStyle(1.5, THEME.colors.steelBorder, 0.5);
    gfx.strokeCircle(cx, cy, 160);

    scene.add
      .text(cx, cy + 132, 'SECTOR 04 // EVACUATION CROSSROAD', {
        fontFamily: THEME.fonts.mono,
        fontSize: '13px',
        color: '#6e7681',
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(1);
  }

  private buildPerimeterBoundary(scene: Phaser.Scene, world: WorldConfig): void {
    const t = world.perimeterThickness;
    const gfx = scene.add.graphics().setDepth(2);

    // Outer hazard frame clearly showing world bounds
    gfx.lineStyle(t, 0x1a1412, 0.95);
    gfx.strokeRect(t / 2, t / 2, world.width - t, world.height - t);

    gfx.lineStyle(3, THEME.colors.dangerRed, 0.85);
    gfx.strokeRect(t, t, world.width - t * 2, world.height - t * 2);

    // Corner warning beacons
    const corners = [
      { x: t + 14, y: t + 14 },
      { x: world.width - t - 14, y: t + 14 },
      { x: t + 14, y: world.height - t - 14 },
      { x: world.width - t - 14, y: world.height - t - 14 },
    ];

    gfx.fillStyle(THEME.colors.hazardYellow, 0.8);
    for (const corner of corners) {
      gfx.fillCircle(corner.x, corner.y, 6);
    }
  }

  private buildTemporaryProps(_scene: Phaser.Scene): void {
    for (const spec of TEMPORARY_PROPS) {
      const texture =
        spec.kind === 'crate' ? TEXTURE_KEYS.CRATE_PROP : TEXTURE_KEYS.BARRIER_PROP;
      const prop = this.staticProps.create(spec.x, spec.y, texture) as Phaser.Physics.Arcade.Image;
      prop.setDepth(5);
      if (spec.angleDeg) {
        prop.setAngle(spec.angleDeg);
      }
      prop.refreshBody();
    }
  }
}
