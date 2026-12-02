/**
 * Shield: a transparent sphere with a bright edge (fresnel).
 * It pulses while it is on and flickers in the last 0.5 s.
 */
import { AdditiveBlending, Mesh, MeshBasicNodeMaterial, SphereGeometry } from 'three/webgpu';
import { color, float, normalView, positionViewDirection, uniform } from 'three/tsl';
import { SHIELD_RADIUS } from '../../config/tuning';

const SHIELD_COLOR = 0x7fe9ff;
const FLICKER_TIME = 0.5;
const FLICKER_RATE = 22;
const PULSE_RATE = 9;

export class ShieldMesh {
  readonly mesh: Mesh;
  private readonly strength = uniform(1);
  private time = 0;

  constructor() {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    // The edge of the sphere, where the surface turns away from the camera, is brightest.
    const facing = normalView.dot(positionViewDirection).abs();
    const edge = float(1).sub(facing).pow(2.2);
    material.colorNode = color(SHIELD_COLOR);
    material.opacityNode = edge.mul(0.95).add(0.07).mul(this.strength);

    this.mesh = new Mesh(new SphereGeometry(SHIELD_RADIUS, 24, 16), material);
    this.mesh.visible = false;
  }

  /** @param shieldTime time for which the shield stays on (0 when it is off) */
  draw(x: number, y: number, shieldTime: number, dt: number): void {
    this.mesh.visible = shieldTime > 0;
    if (!this.mesh.visible) return;
    this.time += dt;
    this.mesh.position.set(x, y, 0);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * PULSE_RATE);
    this.mesh.scale.setScalar(1 + 0.04 * pulse);
    const flickerOff = shieldTime < FLICKER_TIME && Math.floor(shieldTime * FLICKER_RATE) % 2 === 0;
    this.strength.value = flickerOff ? 0.25 : 0.8 + 0.2 * pulse;
  }
}
