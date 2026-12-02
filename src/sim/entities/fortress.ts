import {
  FORTRESS_BAND_CELLS,
  FORTRESS_BAND_RADIUS,
  FORTRESS_CELL_H,
  FORTRESS_CELL_W,
  FORTRESS_HULL_COLS,
  FORTRESS_HULL_OFFSET_Y,
  FORTRESS_HULL_ROWS,
} from '../../config/tuning';

/**
 * The fortress has three layers of protection:
 *  - hull: a grid of cells on the lower side
 *  - band: a ring of cells that rotates around the middle
 *  - pilot: the core. One hit on the pilot destroys the fortress.
 *
 * (x, y) is the centre of the band. The hull is below it and the pilot is
 * above it. In hull and band, 1 is a cell and 0 is a gap.
 */
export interface Fortress {
  alive: boolean;
  x: number;
  y: number;
  prevY: number;
  hull: Uint8Array;
  band: Uint8Array;
  /** Rotation of the band in radians. */
  bandAngle: number;
  prevBandAngle: number;
  /** Distance that the fortress must still move up after it reached the ship. */
  retreat: number;
  fireTimer: number;
  escortTimer: number;
}

export function createFortress(): Fortress {
  return {
    alive: false,
    x: 0,
    y: 0,
    prevY: 0,
    hull: new Uint8Array(FORTRESS_HULL_COLS * FORTRESS_HULL_ROWS),
    band: new Uint8Array(FORTRESS_BAND_CELLS),
    bandAngle: 0,
    prevBandAngle: 0,
    retreat: 0,
    fireTimer: 0,
    escortTimer: 0,
  };
}

export const FORTRESS_HALF_W = (FORTRESS_HULL_COLS * FORTRESS_CELL_W) / 2;

/** Distance from the fortress centre down to its lower edge. */
export const FORTRESS_BOTTOM_OFFSET =
  FORTRESS_HULL_OFFSET_Y + (FORTRESS_HULL_ROWS - 0.5) * FORTRESS_CELL_H;

export function hullCellX(fortress: Fortress, col: number): number {
  return fortress.x - FORTRESS_HALF_W + (col + 0.5) * FORTRESS_CELL_W;
}

export function hullCellY(fortress: Fortress, row: number): number {
  return fortress.y - FORTRESS_HULL_OFFSET_Y - row * FORTRESS_CELL_H;
}

/** Angle of a band cell around the ring. Zero is the front centre. */
export function bandCellAngle(fortress: Fortress, index: number): number {
  return fortress.bandAngle + (index * 2 * Math.PI) / FORTRESS_BAND_CELLS;
}

/** Half-width of a band cell as seen from the front. It is zero at the sides of the ring. */
export function bandCellHalfW(angle: number): number {
  return ((Math.PI * FORTRESS_BAND_RADIUS) / FORTRESS_BAND_CELLS) * Math.max(0, Math.cos(angle));
}

/**
 * Find the front band cell that covers a rectangle with centre x and
 * half-width halfW. Returns the cell index, or -1 if the rectangle is in a gap.
 * Cells on the back half of the ring cannot be hit.
 */
export function bandCellAt(fortress: Fortress, x: number, halfW: number): number {
  for (let i = 0; i < fortress.band.length; i++) {
    if (fortress.band[i] === 0) continue;
    const angle = bandCellAngle(fortress, i);
    if (Math.cos(angle) <= 0) continue;
    const cellX = fortress.x + FORTRESS_BAND_RADIUS * Math.sin(angle);
    if (Math.abs(x - cellX) <= bandCellHalfW(angle) + halfW) return i;
  }
  return -1;
}
