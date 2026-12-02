import {
  BIRD_TOP_MARGIN,
  FORMATION_TOP_Y,
  FORTRESS_BAND_HALF_H,
  FORTRESS_BAND_SPEED,
  FORTRESS_CELL_H,
  FORTRESS_CELL_W,
  FORTRESS_DESCENT_SPEED,
  FORTRESS_ENTER_SPEED,
  FORTRESS_ESCORT_COUNT,
  FORTRESS_ESCORT_GAP,
  FORTRESS_ESCORT_MIN_HEIGHT,
  FORTRESS_ESCORT_RESPAWN,
  FORTRESS_FIRE_INTERVAL,
  FORTRESS_HULL_COLS,
  FORTRESS_HULL_ROWS,
  FORTRESS_PILOT_OFFSET_Y,
  FORTRESS_PILOT_RADIUS,
  FORTRESS_REACH_CLEARANCE,
  FORTRESS_RETREAT_DISTANCE,
  FORTRESS_RETREAT_SPEED,
  FORTRESS_ROOF_OFFSET_Y,
  FORTRESS_START_Y,
  PLAYER_Y,
  PLAYFIELD_H,
  SCORE_FORTRESS_CELL,
  SCORE_PILOT_MAX,
  SCORE_PILOT_MIN,
  SIM_STEP,
} from '../../config/tuning';
import { clearBullets } from '../entities/bullet';
import {
  bandCellAt,
  FORTRESS_BOTTOM_OFFSET,
  FORTRESS_HALF_W,
  hullCellX,
  hullCellY,
  type Fortress,
} from '../entities/fortress';
import { EventType } from '../events';
import type { World } from '../world';
import { circleHitsRect } from './collision';
import { dropBullet, freeBullet } from './enemyFire';
import { respawnEscort, spawnFormation } from './formation';
import { addScore } from './score';

/** Height of the fortress centre at which its lower edge reaches the ship. */
export const FORTRESS_REACH_Y = PLAYER_Y + FORTRESS_REACH_CLEARANCE + FORTRESS_BOTTOM_OFFSET;

/** Height of the escort row for a fortress height. */
function escortFormationY(fortress: Fortress): number {
  const rowY = Math.max(
    PLAYER_Y + FORTRESS_ESCORT_MIN_HEIGHT,
    fortress.y - FORTRESS_BOTTOM_OFFSET - FORTRESS_ESCORT_GAP,
  );
  return rowY - FORMATION_TOP_Y;
}

/** Put the fortress above the playfield with all its cells, and start the escort squad. */
export function spawnFortress(world: World): void {
  const fortress = world.fortress;
  fortress.alive = true;
  fortress.x = 0;
  fortress.y = fortress.prevY = PLAYFIELD_H / 2 + BIRD_TOP_MARGIN + FORTRESS_BOTTOM_OFFSET;
  fortress.hull.fill(1);
  fortress.band.fill(1);
  fortress.bandAngle = fortress.prevBandAngle = 0;
  fortress.retreat = 0;
  fortress.fireTimer = FORTRESS_FIRE_INTERVAL * 2;
  fortress.escortTimer = FORTRESS_ESCORT_RESPAWN;
  spawnFormation(world, [FORTRESS_ESCORT_COUNT]);
  world.formationY = escortFormationY(fortress);
}

/**
 * The pilot bonus is larger when the fortress is higher on the screen:
 * SCORE_PILOT_MAX at the start height, SCORE_PILOT_MIN at the ship height.
 */
export function pilotBonus(fortressY: number): number {
  const t = (fortressY - FORTRESS_REACH_Y) / (FORTRESS_START_Y - FORTRESS_REACH_Y);
  const clamped = Math.max(0, Math.min(1, t));
  return Math.round((SCORE_PILOT_MIN + (SCORE_PILOT_MAX - SCORE_PILOT_MIN) * clamped) / 10) * 10;
}

/**
 * The fortress moves down slowly, its band rotates, it drops bullets from
 * its lower edge, and it replaces dead escort birds.
 * Returns true in the step in which the fortress reaches the ship height.
 */
export function updateFortress(world: World, attack: boolean): boolean {
  const fortress = world.fortress;
  if (!fortress.alive) return false;
  fortress.prevY = fortress.y;
  fortress.prevBandAngle = fortress.bandAngle;
  fortress.bandAngle += FORTRESS_BAND_SPEED * 2 * Math.PI * SIM_STEP;

  let reached = false;
  if (fortress.retreat > 0) {
    const move = Math.min(fortress.retreat, FORTRESS_RETREAT_SPEED * SIM_STEP);
    fortress.y += move;
    fortress.retreat -= move;
  } else if (fortress.y > FORTRESS_START_Y) {
    fortress.y = Math.max(FORTRESS_START_Y, fortress.y - FORTRESS_ENTER_SPEED * SIM_STEP);
  } else if (attack) {
    fortress.y -= FORTRESS_DESCENT_SPEED * world.difficulty * SIM_STEP;
    if (fortress.y <= FORTRESS_REACH_Y) {
      fortress.y = FORTRESS_REACH_Y;
      fortress.retreat = FORTRESS_RETREAT_DISTANCE;
      reached = true;
      world.events.emit(EventType.FortressReached, fortress.x, fortress.y);
    }
  }
  world.formationY = escortFormationY(fortress);
  if (!attack) return reached;

  fortress.fireTimer -= SIM_STEP;
  if (fortress.fireTimer <= 0 && fortress.y <= FORTRESS_START_Y) {
    const bullet = freeBullet(world.enemyBullets);
    if (bullet) {
      const x = fortress.x + world.rng.range(-FORTRESS_HALF_W, FORTRESS_HALF_W);
      dropBullet(world, bullet, x, fortress.y - FORTRESS_BOTTOM_OFFSET);
      fortress.fireTimer = FORTRESS_FIRE_INTERVAL / world.difficulty;
    }
  }

  // Escort birds that die are replaced after a delay, one at a time.
  let escorts = 0;
  for (let i = 0; i < FORTRESS_ESCORT_COUNT; i++) {
    if (world.birds[i]!.alive) escorts++;
  }
  if (escorts < FORTRESS_ESCORT_COUNT) {
    fortress.escortTimer -= SIM_STEP;
    if (fortress.escortTimer <= 0) {
      respawnEscort(world, FORTRESS_ESCORT_COUNT);
      fortress.escortTimer = FORTRESS_ESCORT_RESPAWN;
    }
  } else {
    fortress.escortTimer = FORTRESS_ESCORT_RESPAWN;
  }
  return reached;
}

function destroyFortress(world: World): void {
  const fortress = world.fortress;
  const bonus = pilotBonus(fortress.y);
  fortress.alive = false;
  // The escort squad and all enemy bullets go with the fortress.
  for (let i = 0; i < world.birds.length; i++) {
    const bird = world.birds[i]!;
    if (!bird.alive) continue;
    bird.alive = false;
    world.events.emit(EventType.EnemyKilled, bird.x, bird.y, 0);
  }
  clearBullets(world.enemyBullets);
  world.events.emit(
    EventType.FortressDestroyed,
    fortress.x,
    fortress.y + FORTRESS_PILOT_OFFSET_Y,
    bonus,
  );
  addScore(world, bonus);
}

/**
 * Player bullets against the fortress. A bullet is tested against the hull
 * cells, then the band cells, then the pilot. One bullet destroys one cell.
 * The pilot can be hit only through a gap in the hull and a gap in the band.
 */
export function collideFortress(world: World): void {
  const fortress = world.fortress;
  if (!fortress.alive) return;
  const bullets = world.playerBullets;
  const hullTop = fortress.y - FORTRESS_HULL_OFFSET_Y_TOP;
  const hullBottom = fortress.y - FORTRESS_BOTTOM_OFFSET;

  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (!bullet.alive) continue;
    if (Math.abs(bullet.x - fortress.x) > FORTRESS_HALF_W + bullet.halfW) continue;
    const top = bullet.y + bullet.halfH;
    const bottom = bullet.y - bullet.halfH;
    if (top < hullBottom) continue;

    // 1. Hull: the lowest cell that the bullet touches.
    if (bottom <= hullTop) {
      const col = Math.max(
        0,
        Math.min(
          FORTRESS_HULL_COLS - 1,
          Math.floor((bullet.x - (fortress.x - FORTRESS_HALF_W)) / FORTRESS_CELL_W),
        ),
      );
      let hit = false;
      for (let row = FORTRESS_HULL_ROWS - 1; row >= 0 && !hit; row--) {
        const index = row * FORTRESS_HULL_COLS + col;
        if (fortress.hull[index] === 0) continue;
        const cellY = hullCellY(fortress, row);
        if (top < cellY - FORTRESS_CELL_H / 2 || bottom > cellY + FORTRESS_CELL_H / 2) continue;
        fortress.hull[index] = 0;
        hit = true;
        world.events.emit(
          EventType.FortressCellDestroyed,
          hullCellX(fortress, col),
          cellY,
          SCORE_FORTRESS_CELL,
        );
      }
      if (hit) {
        bullet.alive = false;
        addScore(world, SCORE_FORTRESS_CELL);
        continue;
      }
    }

    // 2. Band: a front cell of the ring at the bullet position.
    if (top >= fortress.y - FORTRESS_BAND_HALF_H && bottom <= fortress.y + FORTRESS_BAND_HALF_H) {
      const cell = bandCellAt(fortress, bullet.x, bullet.halfW);
      if (cell >= 0) {
        fortress.band[cell] = 0;
        bullet.alive = false;
        world.events.emit(
          EventType.FortressCellDestroyed,
          bullet.x,
          fortress.y,
          SCORE_FORTRESS_CELL,
        );
        addScore(world, SCORE_FORTRESS_CELL);
        continue;
      }
    }

    // 3. Pilot.
    if (
      circleHitsRect(
        fortress.x,
        fortress.y + FORTRESS_PILOT_OFFSET_Y,
        FORTRESS_PILOT_RADIUS,
        bullet.x,
        bullet.y,
        bullet.halfW,
        bullet.halfH,
      )
    ) {
      bullet.alive = false;
      destroyFortress(world);
      return;
    }

    // 4. The roof stops all other bullets.
    if (top >= fortress.y + FORTRESS_ROOF_OFFSET_Y) bullet.alive = false;
  }
}

/** Distance from the fortress centre down to the top edge of the hull. */
const FORTRESS_HULL_OFFSET_Y_TOP = FORTRESS_BOTTOM_OFFSET - FORTRESS_HULL_ROWS * FORTRESS_CELL_H;
