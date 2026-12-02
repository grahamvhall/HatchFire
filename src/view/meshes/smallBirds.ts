/**
 * Small birds: a body and two wings on hinges. All birds are drawn with
 * three InstancedMesh objects (bodies, left wings, right wings).
 * The wings flap, and the body turns into the direction of a dive.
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
import { BirdState, DIVE_PATH_POINTS, type SmallBird } from '../../sim/entities/smallBird';

const BODY_COLOR = 0xff3d8b;
const BODY_EMISSIVE = 0xb81457;
const WING_COLOR = 0xffb3d4;
const WING_EMISSIVE = 0xd9488a;

const HINGE_X = 0.14;
const FLAP_ANGLE = 0.75;
const FLAP_RATE = 9;
const FLAP_RATE_DIVE = 18;
/** Part of the flight direction that the body turns to in a dive. */
const DIVE_TURN = 0.85;
/** Rate at which the body turns to its target angle, for each second. */
const TURN_RATE = 10;
/** The nose is tipped toward the camera, so the top of the body shows. */
const BODY_PITCH = 0.45;
/** Roll of the body into a turn, for each unit of speed to the side. */
const ROLL_PER_SPEED = 0.11;
const MAX_ROLL = 1.1;
/**
 * A bird in a dive comes out of the playfield plane toward the camera in the
 * middle of the dive. This is for appearance only: collisions use x and y.
 */
const DIVE_LIFT = 0.9;
const HOVER_LIFT = 0.12;

/** A flat triangle wing. side is -1 for the left wing and +1 for the right wing. */
function createWingGeometry(side: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    // The wing tip is swept back and a small distance below the root.
    new Float32BufferAttribute([0, 0.3, 0, 0, -0.22, 0, side * 0.72, 0.12, -0.08], 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

const ZERO_SCALE = new Matrix4().makeScale(0, 0, 0);

export class SmallBirdMeshes {
  readonly group = new Group();
  private readonly bodies: InstancedMesh;
  private readonly leftWings: InstancedMesh;
  private readonly rightWings: InstancedMesh;
  /** Body angle of each bird, kept between frames for a smooth turn. */
  private readonly angles: Float32Array;
  private readonly rolls: Float32Array;
  private time = 0;

  // Work objects, so that draw() does not allocate.
  private readonly body = new Matrix4();
  private readonly wing = new Matrix4();
  private readonly hinge = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly euler = new Euler();
  private readonly scale = new Vector3(1, 1, 1);

  constructor(poolSize: number) {
    const bodyGeometry = new OctahedronGeometry(0.3);
    bodyGeometry.scale(0.75, 1.5, 0.95);
    const bodyMaterial = new MeshStandardNodeMaterial({
      color: BODY_COLOR,
      emissive: BODY_EMISSIVE,
      roughness: 0.5,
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
    this.angles = new Float32Array(poolSize);
    this.rolls = new Float32Array(poolSize);
    for (const mesh of [this.bodies, this.leftWings, this.rightWings]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.draw([], 0, 0);
  }

  /**
   * @param alpha interpolation factor between the last two simulation states
   * @param dt frame time in seconds, for the wing and turn animation
   */
  draw(pool: readonly SmallBird[], alpha: number, dt: number): void {
    this.time += dt;
    for (let i = 0; i < this.bodies.count; i++) {
      const bird = pool[i];
      if (!bird || !bird.alive) {
        this.angles[i] = 0;
        this.rolls[i] = 0;
        this.bodies.setMatrixAt(i, ZERO_SCALE);
        this.leftWings.setMatrixAt(i, ZERO_SCALE);
        this.rightWings.setMatrixAt(i, ZERO_SCALE);
        continue;
      }

      const diving = bird.state === BirdState.Diving;
      // Angle zero is the nose down. In a dive the nose turns to the flight direction.
      const target = diving ? Math.atan2(bird.vx, -bird.vy) * DIVE_TURN : 0;
      let angle = this.angles[i]!;
      let diff = target - angle;
      if (diff > Math.PI) diff -= 2 * Math.PI;
      if (diff < -Math.PI) diff += 2 * Math.PI;
      angle += diff * Math.min(1, TURN_RATE * dt);
      this.angles[i] = angle;

      // Roll into the turn. The roll and the lift are view effects only.
      const targetRoll = diving
        ? Math.max(-MAX_ROLL, Math.min(MAX_ROLL, bird.vx * ROLL_PER_SPEED))
        : 0;
      const roll = this.rolls[i]! + (targetRoll - this.rolls[i]!) * Math.min(1, TURN_RATE * dt);
      this.rolls[i] = roll;
      const lift = diving
        ? DIVE_LIFT * Math.sin((Math.PI * bird.pathT) / (DIVE_PATH_POINTS - 1))
        : HOVER_LIFT * Math.sin(this.time * 2.2 + i * 0.9);

      this.position.set(
        bird.prevX + (bird.x - bird.prevX) * alpha,
        bird.prevY + (bird.y - bird.prevY) * alpha,
        lift,
      );
      // Order ZYX: the heading first, then the roll about the body, then the pitch.
      this.rotation.setFromEuler(this.euler.set(BODY_PITCH, roll, angle, 'ZYX'));
      this.body.compose(this.position, this.rotation, this.scale);
      this.bodies.setMatrixAt(i, this.body);

      // Each bird has its own flap phase, so the grid does not flap as one.
      const rate = diving ? FLAP_RATE_DIVE : FLAP_RATE;
      const flap = Math.sin(this.time * rate + i * 1.7) * FLAP_ANGLE;

      this.hinge.makeRotationY(flap).setPosition(-HINGE_X, 0, 0);
      this.wing.multiplyMatrices(this.body, this.hinge);
      this.leftWings.setMatrixAt(i, this.wing);

      this.hinge.makeRotationY(-flap).setPosition(HINGE_X, 0, 0);
      this.wing.multiplyMatrices(this.body, this.hinge);
      this.rightWings.setMatrixAt(i, this.wing);
    }
    this.bodies.instanceMatrix.needsUpdate = true;
    this.leftWings.instanceMatrix.needsUpdate = true;
    this.rightWings.instanceMatrix.needsUpdate = true;
  }
}
