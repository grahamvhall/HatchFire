/**
 * A dim outline (a closed Line, because the renderer has no LineLoop support) of the playfield limits. It makes the playfield visible
 * before the game has entities, and it is a check of the camera fit.
 */
import { BufferGeometry, Float32BufferAttribute, LineBasicNodeMaterial, Line } from 'three/webgpu';
import { PLAYFIELD_H, PLAYFIELD_W } from '../config/tuning';

const FRAME_COLOR = 0x1f3a5c;

export function createPlayfieldFrame(): Line {
  const w = PLAYFIELD_W / 2;
  const h = PLAYFIELD_H / 2;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([-w, -h, 0, w, -h, 0, w, h, 0, -w, h, 0, -w, -h, 0], 3),
  );
  return new Line(geometry, new LineBasicNodeMaterial({ color: FRAME_COLOR }));
}
