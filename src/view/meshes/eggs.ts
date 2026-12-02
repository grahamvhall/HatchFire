/**
 * Eggs: a stretched icosphere, drawn as one InstancedMesh. An egg rocks
 * from side to side. Before the hatch, dark cracks appear on it, it shakes,
 * and its colour gets hot.
 */
import {
  BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from 'three/webgpu';
import { EGG_CRACK_TIME, EGG_RADIUS } from '../../config/tuning';
import { EggState, type Egg } from '../../sim/entities/egg';

const EGG_COLOR = 0xd9bf80;
const EGG_EMISSIVE = 0x4a380f;
const EGG_HOT_COLOR = 0xff8a3c;
const CRACK_COLOR = 0x2a1206;
const ROCK_ANGLE = 0.22;
const ROCK_RATE = 2.6;
const SHAKE_RATE = 38;
/** The shell turns about its long axis and nods toward the camera. */
const SPIN_RATE = 0.9;
const NOD_ANGLE = 0.4;
const NOD_RATE = 1.3;

/** A zigzag crack made of thin triangles, on the front of the egg. */
function createCrackGeometry(): BufferGeometry {
  const points = [-0.3, 0.1, -0.12, -0.12, 0.02, 0.14, 0.14, -0.1, 0.3, 0.08];
  const half = 0.035;
  const vertices: number[] = [];
  for (let i = 0; i + 3 < points.length; i += 2) {
    const ax = points[i]!;
    const ay = points[i + 1]!;
    const bx = points[i + 2]!;
    const by = points[i + 3]!;
    vertices.push(ax, ay - half, 0, bx, by - half, 0, bx, by + half, 0);
    vertices.push(ax, ay - half, 0, bx, by + half, 0, ax, ay + half, 0);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  return geometry;
}

const ZERO_SCALE = new Matrix4().makeScale(0, 0, 0);

export class EggMeshes {
  readonly group = new Group();
  private readonly shells: InstancedMesh;
  private readonly cracks: InstancedMesh;
  private time = 0;

  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly euler = new Euler();
  private readonly scale = new Vector3();
  private readonly color = new Color();
  private readonly cool = new Color(0xffffff);
  private readonly hot = new Color(EGG_HOT_COLOR).multiplyScalar(1.6);

  constructor(poolSize: number) {
    const shell = new IcosahedronGeometry(EGG_RADIUS, 1);
    shell.scale(0.82, 1.18, 0.82);
    this.shells = new InstancedMesh(
      shell,
      new MeshStandardNodeMaterial({
        color: EGG_COLOR,
        emissive: EGG_EMISSIVE,
        roughness: 0.55,
        flatShading: true,
      }),
      poolSize,
    );
    this.cracks = new InstancedMesh(
      createCrackGeometry(),
      new MeshBasicNodeMaterial({ color: CRACK_COLOR }),
      poolSize,
    );
    for (const mesh of [this.shells, this.cracks]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    for (let i = 0; i < poolSize; i++) this.shells.setColorAt(i, this.cool);
    this.draw([], 0, 0);
  }

  draw(pool: readonly Egg[], alpha: number, dt: number): void {
    this.time += dt;
    for (let i = 0; i < this.shells.count; i++) {
      const egg = pool[i];
      if (!egg || !egg.alive) {
        this.shells.setMatrixAt(i, ZERO_SCALE);
        this.cracks.setMatrixAt(i, ZERO_SCALE);
        continue;
      }
      const cracking = egg.state === EggState.Cracking;
      // 0 at the start of the Cracking state, 1 at the hatch.
      const progress = cracking ? 1 - Math.max(0, egg.hatchTimer) / EGG_CRACK_TIME : 0;
      const shake = cracking ? Math.sin(this.time * SHAKE_RATE + i) * 0.05 * (0.4 + progress) : 0;

      this.position.set(
        egg.prevX + (egg.x - egg.prevX) * alpha + shake,
        egg.prevY + (egg.y - egg.prevY) * alpha,
        0,
      );
      const rock = Math.sin(this.time * ROCK_RATE + i * 2.1) * ROCK_ANGLE;
      // The crack keeps the rock only, so that it stays on the front of the egg.
      const spin = this.time * SPIN_RATE + i * 1.9;
      const nod = Math.sin(this.time * NOD_RATE + i * 1.1) * NOD_ANGLE;
      this.rotation.setFromEuler(this.euler.set(nod, spin, rock, 'ZXY'));
      const swell = 1 + 0.12 * progress;
      this.matrix.compose(this.position, this.rotation, this.scale.set(swell, swell, swell));
      this.shells.setMatrixAt(i, this.matrix);
      this.shells.setColorAt(i, this.color.copy(this.cool).lerp(this.hot, progress));

      if (cracking) {
        // The crack is in front of the shell and gets longer with time.
        this.position.z = EGG_RADIUS * 1.05;
        this.rotation.setFromEuler(this.euler.set(0, 0, rock, 'XYZ'));
        const length = 0.5 + 1.1 * progress;
        this.matrix.compose(this.position, this.rotation, this.scale.set(length, 1.4, 1));
        this.cracks.setMatrixAt(i, this.matrix);
      } else {
        this.cracks.setMatrixAt(i, ZERO_SCALE);
      }
    }
    this.shells.instanceMatrix.needsUpdate = true;
    this.cracks.instanceMatrix.needsUpdate = true;
    if (this.shells.instanceColor) this.shells.instanceColor.needsUpdate = true;
  }
}
