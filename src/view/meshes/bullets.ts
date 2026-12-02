/**
 * Bullets: short emissive capsules, drawn as one InstancedMesh for each pool.
 */
import { CapsuleGeometry, InstancedMesh, MeshBasicNodeMaterial, Object3D } from 'three/webgpu';
import type { Bullet } from '../../sim/entities/bullet';

const dummy = new Object3D();

export class BulletMeshes {
  readonly mesh: InstancedMesh;

  constructor(poolSize: number, halfW: number, halfH: number, color: number) {
    const geometry = new CapsuleGeometry(halfW, Math.max(0.01, (halfH - halfW) * 2), 2, 6);
    this.mesh = new InstancedMesh(geometry, new MeshBasicNodeMaterial({ color }), poolSize);
    this.mesh.frustumCulled = false;
    this.draw([], 0);
  }

  /** alpha is the interpolation factor between the last two simulation states. */
  draw(pool: readonly Bullet[], alpha: number): void {
    for (let i = 0; i < this.mesh.count; i++) {
      const bullet = pool[i];
      if (bullet && bullet.alive) {
        dummy.position.set(bullet.x, bullet.prevY + (bullet.y - bullet.prevY) * alpha, 0);
        dummy.scale.setScalar(1);
      } else {
        // A bullet that is not alive has a scale of zero, so it draws nothing.
        dummy.position.set(0, 0, 0);
        dummy.scale.setScalar(0);
      }
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
