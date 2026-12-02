/**
 * Particle bursts from one pooled InstancedMesh of small quads.
 * (The WebGPU backend draws point primitives at 1 pixel only, so quads are
 * used. See docs/DECISIONS.md.) This is a view effect: it uses Math.random
 * and has no effect on the simulation.
 */
import {
  AdditiveBlending,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';

const POOL_SIZE = 320;
const DRAG = 2.2;
const PARTICLE_Z = 0.3;

export class Particles {
  readonly mesh: InstancedMesh;
  private readonly x = new Float32Array(POOL_SIZE);
  private readonly y = new Float32Array(POOL_SIZE);
  private readonly vx = new Float32Array(POOL_SIZE);
  private readonly vy = new Float32Array(POOL_SIZE);
  private readonly life = new Float32Array(POOL_SIZE);
  private readonly maxLife = new Float32Array(POOL_SIZE);
  private readonly size = new Float32Array(POOL_SIZE);
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly color = new Color();

  constructor() {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, POOL_SIZE);
    this.mesh.frustumCulled = false;
    this.color.setHex(0xffffff);
    for (let i = 0; i < POOL_SIZE; i++) this.mesh.setColorAt(i, this.color);
    this.update(0);
  }

  /** Start a burst of particles at a point. The oldest particles are used again. */
  burst(x: number, y: number, color: number, count: number, speed: number, life: number): void {
    this.color.setHex(color);
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + 0.75 * Math.random());
      this.x[i] = x;
      this.y[i] = y;
      this.vx[i] = Math.cos(angle) * v;
      this.vy[i] = Math.sin(angle) * v;
      this.maxLife[i] = life * (0.5 + 0.5 * Math.random());
      this.life[i] = this.maxLife[i]!;
      this.size[i] = 0.1 + 0.14 * Math.random();
      this.mesh.setColorAt(i, this.color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    const drag = Math.max(0, 1 - DRAG * dt);
    for (let i = 0; i < POOL_SIZE; i++) {
      let scale = 0;
      if (this.life[i]! > 0) {
        this.life[i]! -= dt;
        this.x[i]! += this.vx[i]! * dt;
        this.y[i]! += this.vy[i]! * dt;
        this.vx[i]! *= drag;
        this.vy[i]! *= drag;
        // A particle gets smaller until its life is complete.
        scale = this.size[i]! * Math.max(0, this.life[i]! / this.maxLife[i]!);
      }
      this.matrix.makeScale(scale, scale, 1).setPosition(this.x[i]!, this.y[i]!, PARTICLE_Z);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
