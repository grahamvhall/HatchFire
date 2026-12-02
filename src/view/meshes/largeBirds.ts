/**
 * Large birds: a body and two large wings. All large birds are drawn with
 * three InstancedMesh objects, but each wing has its own matrix, so a wing
 * that is shot off can shrink and grow back.
 */
import {
  BufferGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  OctahedronGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';
import {
  LARGE_BIRD_WING_HALF_W,
  LARGE_BIRD_WING_OFFSET_X,
  WING_REGROW_TIME,
} from '../../config/tuning';
import type { LargeBird } from '../../sim/entities/largeBird';

const BODY_COLOR = 0x8a5cff;
const BODY_EMISSIVE = 0x4a22c4;
const WING_COLOR = 0xa78cf0;
const WING_EMISSIVE = 0x5231c0;

const WING_SPAN = LARGE_BIRD_WING_OFFSET_X + LARGE_BIRD_WING_HALF_W;
const HINGE_X = 0.3;
const FLAP_ANGLE = 0.7;
const FLAP_RATE = 5;
/** Size of a wing just after it is shot off. */
const WING_STUB_SCALE = 0.12;
const BANK_ANGLE = 0.35;
/** Roll about the body into the direction of movement. */
// Small, so that the two wings always show: a hidden wing would look like a wing that was shot off.
const ROLL_ANGLE = 0.16;
/** The nose tips toward the camera in a swoop and away from it in a climb. */
const PITCH_PER_SPEED = 0.07;
const MAX_PITCH = 0.4;
const BASE_PITCH = 0.25;

/** A swept wing. side is -1 for the left wing and +1 for the right wing. */
function createWingGeometry(side: number): BufferGeometry {
  const span = WING_SPAN - HINGE_X;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        // Inner panel
        0,
        0.42,
        0,
        0,
        -0.3,
        0,
        side * span * 0.55,
        0.3,
        0,
        // Outer panel, swept back to a tip
        0,
        -0.3,
        0,
        side * span,
        -0.18,
        0,
        side * span * 0.55,
        0.3,
        0,
      ],
      3,
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}

const ZERO_SCALE = new Matrix4().makeScale(0, 0, 0);

export class LargeBirdMeshes {
  readonly group = new Group();
  private readonly bodies: InstancedMesh;
  private readonly leftWings: InstancedMesh;
  private readonly rightWings: InstancedMesh;
  private time = 0;

  private readonly body = new Matrix4();
  private readonly wing = new Matrix4();
  private readonly hinge = new Matrix4();
  private readonly wingScale = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly euler = new Euler();
  private readonly scale = new Vector3(1, 1, 1);

  constructor(poolSize: number) {
    const bodyGeometry = new OctahedronGeometry(0.6);
    bodyGeometry.scale(0.75, 1.25, 0.9);
    const bodyMaterial = new MeshStandardNodeMaterial({
      color: BODY_COLOR,
      emissive: BODY_EMISSIVE,
      roughness: 0.45,
      flatShading: true,
    });
    const wingMaterial = new MeshStandardNodeMaterial({
      color: WING_COLOR,
      emissive: WING_EMISSIVE,
      roughness: 0.6,
      flatShading: true,
      side: DoubleSide,
    });
    this.bodies = new InstancedMesh(bodyGeometry, bodyMaterial, poolSize);
    this.leftWings = new InstancedMesh(createWingGeometry(-1), wingMaterial, poolSize);
    this.rightWings = new InstancedMesh(createWingGeometry(1), wingMaterial, poolSize);
    for (const mesh of [this.bodies, this.leftWings, this.rightWings]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.draw([], 0, 0);
  }

  /** A wing that was shot off is a small stub, and grows back near the end of the timer. */
  private static wingSize(timer: number): number {
    if (timer <= 0) return 1;
    const regrown = 1 - timer / WING_REGROW_TIME;
    return WING_STUB_SCALE + (1 - WING_STUB_SCALE) * regrown * regrown * regrown;
  }

  draw(pool: readonly LargeBird[], alpha: number, dt: number): void {
    this.time += dt;
    for (let i = 0; i < this.bodies.count; i++) {
      const bird = pool[i];
      if (!bird || !bird.alive) {
        this.bodies.setMatrixAt(i, ZERO_SCALE);
        this.leftWings.setMatrixAt(i, ZERO_SCALE);
        this.rightWings.setMatrixAt(i, ZERO_SCALE);
        continue;
      }
      this.position.set(
        bird.prevX + (bird.x - bird.prevX) * alpha,
        bird.prevY + (bird.y - bird.prevY) * alpha,
        0,
      );
      // The body leans into its direction of movement.
      const pitch =
        BASE_PITCH + Math.max(-MAX_PITCH, Math.min(MAX_PITCH, -bird.vy * PITCH_PER_SPEED));
      this.rotation.setFromEuler(
        this.euler.set(pitch, bird.dir * ROLL_ANGLE, -bird.dir * BANK_ANGLE * 0.5, 'ZYX'),
      );
      this.body.compose(this.position, this.rotation, this.scale);
      this.bodies.setMatrixAt(i, this.body);

      const flap = Math.sin(this.time * FLAP_RATE + i * 1.3) * FLAP_ANGLE;

      let size = LargeBirdMeshes.wingSize(bird.leftWingTimer);
      this.hinge.makeRotationY(flap).setPosition(-HINGE_X, 0, 0);
      this.wing
        .multiplyMatrices(this.body, this.hinge)
        .multiply(this.wingScale.makeScale(size, size, size));
      this.leftWings.setMatrixAt(i, this.wing);

      size = LargeBirdMeshes.wingSize(bird.rightWingTimer);
      this.hinge.makeRotationY(-flap).setPosition(HINGE_X, 0, 0);
      this.wing
        .multiplyMatrices(this.body, this.hinge)
        .multiply(this.wingScale.makeScale(size, size, size));
      this.rightWings.setMatrixAt(i, this.wing);
    }
    this.bodies.instanceMatrix.needsUpdate = true;
    this.leftWings.instanceMatrix.needsUpdate = true;
    this.rightWings.instanceMatrix.needsUpdate = true;
  }
}
