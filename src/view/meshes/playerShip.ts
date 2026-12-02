/**
 * Player ship: a wedge body with two fins, built from code.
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
} from 'three/webgpu';

const HULL_COLOR = 0x2c8fb8;
const HULL_EMISSIVE = 0x0f5f86;
const FIN_COLOR = 0xdff6ff;
const FIN_EMISSIVE = 0x5fb8d8;
const ENGINE_COLOR = 0xffb347;

type Point = readonly [number, number, number];

/** A wedge with flat faces: a nose, two rear corners, a top ridge and a keel. */
function createWedgeGeometry(): BufferGeometry {
  const nose: Point = [0, 0.85, 0];
  const rearLeft: Point = [-0.5, -0.6, 0];
  const rearRight: Point = [0.5, -0.6, 0];
  const ridge: Point = [0, -0.4, 0.34];
  const keel: Point = [0, -0.5, -0.14];

  const faces: Point[][] = [
    [nose, rearLeft, ridge],
    [nose, ridge, rearRight],
    [rearLeft, rearRight, ridge],
    [nose, keel, rearLeft],
    [nose, rearRight, keel],
    [rearLeft, keel, rearRight],
  ];

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export interface PlayerShipMesh {
  /** Set the position on this object. */
  readonly root: Group;
  /** Set rotation.y on this object to bank the ship. */
  readonly bank: Group;
}

export function createPlayerShip(): PlayerShipMesh {
  const root = new Group();
  const bank = new Group();
  root.add(bank);

  const hullMaterial = new MeshStandardNodeMaterial({
    color: HULL_COLOR,
    emissive: HULL_EMISSIVE,
    roughness: 0.45,
    metalness: 0.2,
    flatShading: true,
    side: DoubleSide,
  });
  bank.add(new Mesh(createWedgeGeometry(), hullMaterial));

  const finMaterial = new MeshStandardNodeMaterial({
    color: FIN_COLOR,
    emissive: FIN_EMISSIVE,
    roughness: 0.5,
    flatShading: true,
  });
  const finGeometry = new BoxGeometry(0.1, 0.62, 0.3);
  for (const side of [-1, 1]) {
    const fin = new Mesh(finGeometry, finMaterial);
    fin.position.set(side * 0.46, -0.52, 0.08);
    fin.rotation.z = side * 0.28;
    bank.add(fin);
  }

  const engine = new Mesh(
    new BoxGeometry(0.3, 0.14, 0.16),
    new MeshBasicNodeMaterial({ color: ENGINE_COLOR }),
  );
  engine.position.set(0, -0.62, 0.08);
  bank.add(engine);

  return { root, bank };
}
