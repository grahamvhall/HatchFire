/**
 * Fortress: a hull of box cells and a band of cells that rotates around the
 * middle (two InstancedMesh objects), a pilot core, and a solid roof.
 * The band is a ring in depth: its cells go across the front and then
 * behind the fortress, where they are not drawn.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  SphereGeometry,
} from 'three/webgpu';
import {
  FORTRESS_BAND_CELLS,
  FORTRESS_BAND_HALF_H,
  FORTRESS_BAND_RADIUS,
  FORTRESS_CELL_H,
  FORTRESS_CELL_W,
  FORTRESS_HULL_COLS,
  FORTRESS_HULL_ROWS,
  FORTRESS_PILOT_OFFSET_Y,
  FORTRESS_PILOT_RADIUS,
  FORTRESS_ROOF_OFFSET_Y,
} from '../../config/tuning';
import { FORTRESS_HALF_W, hullCellX, hullCellY, type Fortress } from '../../sim/entities/fortress';

const HULL_COLOR = 0x1fd69a;
const HULL_EMISSIVE = 0x0b7a55;
const BAND_COLOR = 0xffc94a;
const BAND_EMISSIVE = 0xa86a08;
const ROOF_COLOR = 0x123a4a;
const ROOF_EMISSIVE = 0x06202c;
const PILOT_COLOR = 0xfff3b0;

/** Depth of the band ring as a part of its radius. A flat ring keeps the front cells in place. */
const BAND_DEPTH = 0.3;
const CELL_GAP = 0.06;
const PILOT_PULSE_RATE = 6;
/** The hull is a curved wall: its sides are this distance behind its centre. */
const HULL_CURVE_DEPTH = 1.3;
/** Each lower row of the hull is this distance behind the row above it. */
const HULL_ROW_STEP = 0.14;
/** The fortress turns slowly from side to side, and leans toward the camera. */
const WOBBLE_ANGLE = 0.09;
const WOBBLE_RATE = 0.6;
const LEAN_ANGLE = 0.16;

const ZERO_SCALE = new Matrix4().makeScale(0, 0, 0);

export class FortressMesh {
  readonly group = new Group();
  private readonly hull: InstancedMesh;
  private readonly band: InstancedMesh;
  private readonly pilot: Mesh;
  private readonly matrix = new Matrix4();
  private time = 0;

  constructor() {
    this.hull = new InstancedMesh(
      new BoxGeometry(FORTRESS_CELL_W - CELL_GAP, FORTRESS_CELL_H - CELL_GAP, 0.7),
      new MeshStandardNodeMaterial({
        color: HULL_COLOR,
        emissive: HULL_EMISSIVE,
        roughness: 0.5,
        metalness: 0.2,
        flatShading: true,
      }),
      FORTRESS_HULL_COLS * FORTRESS_HULL_ROWS,
    );

    const bandCellW = (2 * Math.PI * FORTRESS_BAND_RADIUS) / FORTRESS_BAND_CELLS - CELL_GAP;
    this.band = new InstancedMesh(
      new BoxGeometry(bandCellW, FORTRESS_BAND_HALF_H * 2, 0.16),
      new MeshStandardNodeMaterial({
        color: BAND_COLOR,
        emissive: BAND_EMISSIVE,
        roughness: 0.4,
        metalness: 0.3,
        flatShading: true,
      }),
      FORTRESS_BAND_CELLS,
    );

    // The roof: a low dome above the band, behind the pilot.
    const roofGeometry = new SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    roofGeometry.scale(FORTRESS_HALF_W, 2.1, 1.1);
    const roof = new Mesh(
      roofGeometry,
      new MeshStandardNodeMaterial({
        color: ROOF_COLOR,
        emissive: ROOF_EMISSIVE,
        roughness: 0.7,
        flatShading: true,
      }),
    );
    roof.position.set(0, FORTRESS_ROOF_OFFSET_Y - 0.1, -0.9);

    // The core: a dark drum inside the band. A gap in the band shows it.
    const coreGeometry = new CylinderGeometry(
      FORTRESS_BAND_RADIUS * 0.94,
      FORTRESS_BAND_RADIUS * 0.94,
      0.8,
      20,
    );
    coreGeometry.scale(1, 1, BAND_DEPTH);
    const core = new Mesh(
      coreGeometry,
      new MeshStandardNodeMaterial({
        color: 0x0a1c26,
        emissive: 0x03090d,
        roughness: 0.8,
        flatShading: true,
      }),
    );
    this.group.add(core);

    this.pilot = new Mesh(
      new IcosahedronGeometry(FORTRESS_PILOT_RADIUS, 0),
      new MeshBasicNodeMaterial({ color: PILOT_COLOR }),
    );
    this.pilot.position.set(0, FORTRESS_PILOT_OFFSET_Y, 0.4);

    for (const mesh of [this.hull, this.band]) mesh.frustumCulled = false;
    this.group.add(roof, this.hull, this.band, this.pilot);
    this.group.visible = false;
  }

  draw(fortress: Fortress, alpha: number, dt: number): void {
    this.group.visible = fortress.alive;
    if (!fortress.alive) return;
    this.time += dt;
    const y = fortress.prevY + (fortress.y - fortress.prevY) * alpha;
    this.group.position.set(fortress.x, y, 0);
    this.group.rotation.set(LEAN_ANGLE, Math.sin(this.time * WOBBLE_RATE) * WOBBLE_ANGLE, 0);

    // Hull cells, in the local space of the group.
    for (let row = 0; row < FORTRESS_HULL_ROWS; row++) {
      for (let col = 0; col < FORTRESS_HULL_COLS; col++) {
        const index = row * FORTRESS_HULL_COLS + col;
        if (fortress.hull[index] === 0) {
          this.hull.setMatrixAt(index, ZERO_SCALE);
          continue;
        }
        // The cells follow a curve in depth and turn to face out from it.
        const side = (col + 0.5) / FORTRESS_HULL_COLS - 0.5;
        this.matrix
          .makeRotationY(side * 0.9)
          .setPosition(
            hullCellX(fortress, col) - fortress.x,
            hullCellY(fortress, row) - fortress.y,
            -HULL_CURVE_DEPTH * 4 * side * side - row * HULL_ROW_STEP,
          );
        this.hull.setMatrixAt(index, this.matrix);
      }
    }
    this.hull.instanceMatrix.needsUpdate = true;

    // Band cells on a ring around the y axis.
    const angle0 = fortress.prevBandAngle + (fortress.bandAngle - fortress.prevBandAngle) * alpha;
    for (let i = 0; i < FORTRESS_BAND_CELLS; i++) {
      if (fortress.band[i] === 0) {
        this.band.setMatrixAt(i, ZERO_SCALE);
        continue;
      }
      const angle = angle0 + (i * 2 * Math.PI) / FORTRESS_BAND_CELLS;
      // Cells on the back half of the ring are behind the fortress and are not drawn.
      if (Math.cos(angle) <= 0) {
        this.band.setMatrixAt(i, ZERO_SCALE);
        continue;
      }
      this.matrix
        .makeRotationY(angle)
        .setPosition(
          FORTRESS_BAND_RADIUS * Math.sin(angle),
          0,
          FORTRESS_BAND_RADIUS * BAND_DEPTH * Math.cos(angle),
        );
      this.band.setMatrixAt(i, this.matrix);
    }
    this.band.instanceMatrix.needsUpdate = true;

    this.pilot.rotation.y = this.time * 1.5;
    this.pilot.rotation.x = this.time * 0.9;
    this.pilot.scale.setScalar(1 + 0.1 * Math.sin(this.time * PILOT_PULSE_RATE));
  }
}
