/**
 * Debris: small solid shards that tumble in 3D and fly out of the playfield
 * plane, toward the camera and away from it. One pooled InstancedMesh.
 * This is a view effect: it uses Math.random and has no effect on the simulation.
 */
import {
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  TetrahedronGeometry,
  Vector3,
} from 'three/webgpu';

const POOL_SIZE = 140;
const DRAG = 1.4;
/** Shards go toward the camera more than away from it, so they get larger on the screen. */
const Z_SPEED_MIN = -2;
const Z_SPEED_MAX = 9;

export class Debris {
  readonly mesh: InstancedMesh;
  private readonly pos = new Float32Array(POOL_SIZE * 3);
  private readonly vel = new Float32Array(POOL_SIZE * 3);
  private readonly rot = new Float32Array(POOL_SIZE * 3);
  private readonly spin = new Float32Array(POOL_SIZE * 3);
  private readonly life = new Float32Array(POOL_SIZE);
  private readonly maxLife = new Float32Array(POOL_SIZE);
  private readonly size = new Float32Array(POOL_SIZE);
  private next = 0;

  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly euler = new Euler();
  private readonly scale = new Vector3();
  private readonly color = new Color();

  constructor() {
    const material = new MeshStandardNodeMaterial({
      roughness: 0.4,
      metalness: 0.1,
      flatShading: true,
    });
    this.mesh = new InstancedMesh(new TetrahedronGeometry(1), material, POOL_SIZE);
    this.mesh.frustumCulled = false;
    this.color.setHex(0xffffff);
    for (let i = 0; i < POOL_SIZE; i++) this.mesh.setColorAt(i, this.color);
    this.update(0);
  }

  /** Throw shards from a point. The oldest shards are used again. */
  burst(x: number, y: number, color: number, count: number, speed: number, life: number): void {
    this.color.setHex(color);
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + 0.7 * Math.random());
      const k = i * 3;
      this.pos[k] = x;
      this.pos[k + 1] = y;
      this.pos[k + 2] = 0;
      this.vel[k] = Math.cos(angle) * v;
      this.vel[k + 1] = Math.sin(angle) * v;
      this.vel[k + 2] = Z_SPEED_MIN + (Z_SPEED_MAX - Z_SPEED_MIN) * Math.random();
      for (let axis = 0; axis < 3; axis++) {
        this.rot[k + axis] = Math.random() * Math.PI * 2;
        this.spin[k + axis] = (Math.random() * 2 - 1) * 9;
      }
      this.maxLife[i] = life * (0.6 + 0.4 * Math.random());
      this.life[i] = this.maxLife[i]!;
      this.size[i] = 0.1 + 0.12 * Math.random();
      this.mesh.setColorAt(i, this.color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    const drag = Math.max(0, 1 - DRAG * dt);
    for (let i = 0; i < POOL_SIZE; i++) {
      const k = i * 3;
      let size = 0;
      if (this.life[i]! > 0) {
        this.life[i]! -= dt;
        for (let axis = 0; axis < 3; axis++) {
          this.pos[k + axis]! += this.vel[k + axis]! * dt;
          this.vel[k + axis]! *= drag;
          this.rot[k + axis]! += this.spin[k + axis]! * dt;
        }
        // A shard gets smaller in the last part of its life.
        const left = Math.max(0, this.life[i]! / this.maxLife[i]!);
        size = this.size[i]! * Math.min(1, left * 2.5);
      }
      this.position.set(this.pos[k]!, this.pos[k + 1]!, this.pos[k + 2]!);
      this.rotation.setFromEuler(this.euler.set(this.rot[k]!, this.rot[k + 1]!, this.rot[k + 2]!));
      this.matrix.compose(this.position, this.rotation, this.scale.set(size, size, size));
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
