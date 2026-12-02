/**
 * Player ship, built from code: a wedge body with a canopy, two swept wings
 * that slope down, and two upright tail fins.
 * The nose points up the playfield (+y). The top surface faces the camera (+z).
 */
import {
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  OctahedronGeometry,
} from 'three/webgpu';

const HULL_COLOR = 0x2c8fb8;
const HULL_EMISSIVE = 0x0f5f86;
const WING_COLOR = 0x1f6f96;
const WING_EMISSIVE = 0x0b4868;
const FIN_COLOR = 0xdff6ff;
const FIN_EMISSIVE = 0x5fb8d8;
const CANOPY_COLOR = 0xbdf3ff;
const CANOPY_EMISSIVE = 0x3fa9cf;
const ENGINE_COLOR = 0xffb347;

type Point = readonly [number, number, number];

function createFacetGeometry(faces: Point[][]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A wedge with flat faces: a nose, two rear corners, a high ridge and a keel. */
function createWedgeGeometry(): BufferGeometry {
  const nose: Point = [0, 0.85, 0.02];
  const rearLeft: Point = [-0.4, -0.6, 0];
  const rearRight: Point = [0.4, -0.6, 0];
  const ridge: Point = [0, -0.35, 0.42];
  const keel: Point = [0, -0.5, -0.2];
  return createFacetGeometry([
    [nose, rearLeft, ridge],
    [nose, ridge, rearRight],
    [rearLeft, rearRight, ridge],
    [nose, keel, rearLeft],
    [nose, rearRight, keel],
    [rearLeft, keel, rearRight],
  ]);
}

/** A swept wing with a tip that is lower than its root. side is -1 or +1. */
function createWingGeometry(side: number): BufferGeometry {
  const rootFront: Point = [side * 0.2, 0.1, 0.1];
  const rootRear: Point = [side * 0.3, -0.58, 0.08];
  const tip: Point = [side * 0.68, -0.66, -0.2];
  const under: Point = [side * 0.3, -0.4, -0.06];
  return createFacetGeometry([
    [rootFront, rootRear, tip],
    [rootFront, tip, under],
    [rootRear, under, tip],
  ]);
}

export interface PlayerShipMesh {
  /** Set the position on this object. */
  readonly root: Group;
  /** Set the rotation on this object to bank the ship. */
  readonly bank: Group;
  /** The engine flame. Set its scale for a flicker. */
  readonly flame: Mesh;
}

export function createPlayerShip(): PlayerShipMesh {
  const root = new Group();
  const bank = new Group();
  root.add(bank);

  const hullMaterial = new MeshStandardNodeMaterial({
    color: HULL_COLOR,
    emissive: HULL_EMISSIVE,
    roughness: 0.4,
    metalness: 0.25,
    flatShading: true,
    side: DoubleSide,
  });
  bank.add(new Mesh(createWedgeGeometry(), hullMaterial));

  const wingMaterial = new MeshStandardNodeMaterial({
    color: WING_COLOR,
    emissive: WING_EMISSIVE,
    roughness: 0.5,
    metalness: 0.2,
    flatShading: true,
    side: DoubleSide,
  });
  bank.add(new Mesh(createWingGeometry(-1), wingMaterial));
  bank.add(new Mesh(createWingGeometry(1), wingMaterial));

  const canopyGeometry = new OctahedronGeometry(0.2);
  canopyGeometry.scale(0.6, 1.5, 0.7);
  const canopy = new Mesh(
    canopyGeometry,
    new MeshStandardNodeMaterial({
      color: CANOPY_COLOR,
      emissive: CANOPY_EMISSIVE,
      roughness: 0.2,
      flatShading: true,
    }),
  );
  canopy.position.set(0, 0.05, 0.26);
  bank.add(canopy);

  // Upright tail fins: thin in x, tall in z.
  const finMaterial = new MeshStandardNodeMaterial({
    color: FIN_COLOR,
    emissive: FIN_EMISSIVE,
    roughness: 0.5,
    flatShading: true,
  });
  const finGeometry = new BoxGeometry(0.07, 0.4, 0.42);
  for (const side of [-1, 1]) {
    const fin = new Mesh(finGeometry, finMaterial);
    fin.position.set(side * 0.34, -0.5, 0.24);
    fin.rotation.set(-0.35, side * 0.3, 0);
    bank.add(fin);
  }

  const flame = new Mesh(
    new OctahedronGeometry(0.14),
    new MeshBasicNodeMaterial({ color: ENGINE_COLOR }),
  );
  flame.position.set(0, -0.68, 0.08);
  bank.add(flame);

  return { root, bank, flame };
}
