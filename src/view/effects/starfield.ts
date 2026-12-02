/**
 * Starfield: three layers at different z depths that scroll down at
 * different speeds (design document, section 3).
 *
 * Each layer is one InstancedMesh of small quads. WebGPU draws point
 * primitives at 1 pixel only, so quads are used to control the star size
 * (see docs/DECISIONS.md). Each layer holds its stars twice, the second copy
 * one layer-height above the first, so the layer can scroll and wrap with no
 * visible jump and with no buffer update.
 */
import {
  AdditiveBlending,
  Color,
  Group,
  InstancedMesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
} from 'three/webgpu';
import { PLAYFIELD_H, PLAYFIELD_W } from '../../config/tuning';
import { Rng } from '../../sim/rng';

interface LayerDef {
  z: number;
  count: number;
  speed: number;
  size: number;
  brightness: number;
}

const LAYERS: readonly LayerDef[] = [
  { z: -30, count: 140, speed: 0.6, size: 0.1, brightness: 0.45 },
  { z: -16, count: 80, speed: 1.4, size: 0.13, brightness: 0.7 },
  { z: -6, count: 36, speed: 3.0, size: 0.17, brightness: 1.0 },
];

/** Star tints: mostly white, with some warm and some cool stars. */
const TINTS: readonly number[] = [0xffffff, 0xffffff, 0xbfd4ff, 0xffe2b8, 0x9fe8ff];

/** The layers are larger than the playfield to fill tall screens and deep layers. */
const AREA_SCALE_W = 1.5;
const AREA_SCALE_H = 1.7;
const STARFIELD_SEED = 0x57a25;

interface Layer {
  mesh: InstancedMesh;
  height: number;
  speed: number;
  offset: number;
  /** Part of the tilt parallax that moves this layer. Near layers move more. */
  parallax: number;
}

export class Starfield {
  readonly group = new Group();
  private readonly layers: Layer[] = [];

  /** @param cameraDistance distance from the camera to the playfield plane */
  constructor(cameraDistance: number) {
    const rng = new Rng(STARFIELD_SEED);
    const geometry = new PlaneGeometry(1, 1);
    const dummy = new Object3D();
    const color = new Color();

    for (const def of LAYERS) {
      // A layer behind the playfield must be larger to cover the same screen area.
      const depthScale = (cameraDistance - def.z) / cameraDistance;
      const width = PLAYFIELD_W * AREA_SCALE_W * depthScale;
      const height = PLAYFIELD_H * AREA_SCALE_H * depthScale;

      const material = new MeshBasicNodeMaterial({
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new InstancedMesh(geometry, material, def.count * 2);
      mesh.frustumCulled = false;

      for (let i = 0; i < def.count; i++) {
        const x = rng.range(-width / 2, width / 2);
        const y = rng.range(-height / 2, height / 2);
        const size = def.size * depthScale * rng.range(0.6, 1.4);
        const tint = TINTS[rng.int(TINTS.length)] ?? 0xffffff;
        color.setHex(tint).multiplyScalar(def.brightness * rng.range(0.5, 1));

        for (let copy = 0; copy < 2; copy++) {
          dummy.position.set(x, y + copy * height, 0);
          // Diamond shape: a quad turned 45 degrees.
          dummy.rotation.z = Math.PI / 4;
          dummy.scale.set(size, size, 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i * 2 + copy, dummy.matrix);
          mesh.setColorAt(i * 2 + copy, color);
        }
      }

      mesh.position.z = def.z;
      this.group.add(mesh);
      this.layers.push({
        mesh,
        height,
        speed: def.speed,
        offset: 0,
        parallax: 0.5 + this.layers.length * 0.75,
      });
    }
  }

  private parallaxX = 0;
  private parallaxY = 0;

  /** Move the layers a small distance with the device tilt. */
  setParallax(x: number, y: number): void {
    this.parallaxX = x;
    this.parallaxY = y;
  }

  /** Scroll the layers. dt is in seconds. */
  update(dt: number): void {
    for (const layer of this.layers) {
      layer.offset = (layer.offset + layer.speed * dt) % layer.height;
      layer.mesh.position.y = -layer.offset - this.parallaxY * layer.parallax;
      layer.mesh.position.x = -this.parallaxX * layer.parallax;
    }
  }
}
