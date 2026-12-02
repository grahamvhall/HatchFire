/**
 * A distant planet behind the starfield. It gives the scene depth: it moves
 * less than the stars when the camera moves. It has no effect on gameplay.
 */
import {
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  TorusGeometry,
} from 'three/webgpu';

const PLANET_COLOR = 0x1c2750;
const PLANET_EMISSIVE = 0x070a1c;
const RING_COLOR = 0x33447e;
const SPIN_RATE = 0.04;

export class Planet {
  readonly group = new Group();
  private readonly body: Mesh;

  /** @param cameraDistance distance from the camera to the playfield plane */
  constructor(cameraDistance: number) {
    const z = -70;
    // An object behind the playfield must be larger and further out to have the same place on the screen.
    const depthScale = (cameraDistance - z) / cameraDistance;

    this.body = new Mesh(
      new IcosahedronGeometry(1.5 * depthScale, 1),
      new MeshStandardNodeMaterial({
        color: PLANET_COLOR,
        emissive: PLANET_EMISSIVE,
        roughness: 0.9,
        flatShading: true,
      }),
    );
    const ring = new Mesh(
      new TorusGeometry(2.5 * depthScale, 0.09 * depthScale, 3, 40),
      new MeshStandardNodeMaterial({
        color: RING_COLOR,
        emissive: 0x0d1330,
        roughness: 0.8,
        flatShading: true,
      }),
    );
    ring.rotation.set(1.25, 0.35, 0);
    this.group.add(this.body, ring);
    // Near the top right corner, away from the centre of the play area.
    this.group.position.set(7.2 * depthScale, 17 * depthScale, z);
  }

  update(dt: number): void {
    this.body.rotation.y += SPIN_RATE * dt;
  }
}
