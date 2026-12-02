import { describe, expect, it } from 'vitest';
import { STAGES } from '../../src/config/stages';
import {
  EGG_COUNT,
  EGG_CRACK_TIME,
  EGG_FLOOR_Y,
  EGG_SWAY_AMPLITUDE,
  PLAYFIELD_W,
  SCORE_EGG,
  SCORE_LARGE_BIRD_BODY,
  SCORE_LARGE_BIRD_SWOOP,
  SCORE_LARGE_BIRD_WING,
  WING_REGROW_TIME,
} from '../../src/config/tuning';
import { EggState } from '../../src/sim/entities/egg';
import {
  HitZone,
  largeBirdHitZone,
  LargeBirdState,
  type LargeBird,
} from '../../src/sim/entities/largeBird';
import { GameState } from '../../src/sim/stateMachine';
import { spawnLargeBird } from '../../src/sim/systems/largeBirds';
import { countEnemies, stepWorld, type World } from '../../src/sim/world';
import { IDLE, playingStage, runSeconds } from './helpers';

const stage3 = STAGES[2]!;
const stage4 = STAGES[3]!;
if (stage3.kind !== 'eggs' || stage4.kind !== 'eggs') throw new Error('Stages 3 and 4 are eggs');

function alive<T extends { alive: boolean }>(pool: readonly T[]): T[] {
  return pool.filter((e) => e.alive);
}

function shootAt(world: World, x: number, y: number): void {
  const bullet = world.playerBullets[0]!;
  bullet.alive = true;
  bullet.x = x;
  bullet.y = y;
  bullet.prevY = y;
  bullet.vy = 0;
  stepWorld(world, IDLE);
  bullet.alive = false;
}

/** A world of stage 3 with no eggs and one large bird that does not move far in one step. */
function worldWithBird(): { world: World; bird: LargeBird } {
  const world = playingStage(2);
  world.player.invulnerable = 99999;
  for (const egg of world.eggs) egg.alive = false;
  spawnLargeBird(world, 0, 6);
  const bird = alive(world.largeBirds)[0]!;
  return { world, bird };
}

describe('eggs', () => {
  it('has EGG_COUNT eggs in stage 3, each with its own hatch time in the stage range', () => {
    const world = playingStage(2);
    const eggs = alive(world.eggs);
    expect(eggs.length).toBe(EGG_COUNT);
    for (const egg of eggs) {
      expect(egg.hatchTimer).toBeGreaterThanOrEqual(stage3.hatchTimeMin);
      expect(egg.hatchTimer).toBeLessThan(stage3.hatchTimeMax);
    }
    expect(new Set(eggs.map((e) => e.hatchTimer)).size).toBe(EGG_COUNT);
  });

  it('has faster hatch times and faster large birds in stage 4', () => {
    const world = playingStage(3);
    for (const egg of alive(world.eggs)) {
      expect(egg.hatchTimer).toBeGreaterThanOrEqual(stage4.hatchTimeMin);
      expect(egg.hatchTimer).toBeLessThan(stage4.hatchTimeMax);
    }
    expect(world.largeBirdSpeed).toBe(stage4.largeBirdSpeed);
    expect(stage4.largeBirdSpeed).toBeGreaterThan(stage3.largeBirdSpeed);
    expect(stage4.hatchTimeMax).toBeLessThan(stage3.hatchTimeMax);
  });

  it('sways, wraps at the sides and stays above the floor height', () => {
    const world = playingStage(2);
    world.player.invulnerable = 99999;
    for (const egg of world.eggs) egg.hatchTimer = 99999;
    let wrapped = false;
    for (let i = 0; i < 60 * 40; i++) {
      const xs = world.eggs.map((e) => e.x);
      stepWorld(world, IDLE);
      world.eggs.forEach((egg, n) => {
        if (Math.abs(egg.x - xs[n]!) > PLAYFIELD_W / 2) wrapped = true;
        expect(Math.abs(egg.x)).toBeLessThanOrEqual(PLAYFIELD_W / 2 + egg.radius + 0.001);
        expect(egg.y).toBeGreaterThanOrEqual(EGG_FLOOR_Y - EGG_SWAY_AMPLITUDE - 0.001);
      });
    }
    expect(wrapped).toBe(true);
    expect(world.state).toBe(GameState.Playing);
  });

  it('is destroyed by one bullet and gives the egg score', () => {
    const world = playingStage(2);
    runSeconds(world, IDLE, 3);
    const egg = alive(world.eggs)[0]!;
    shootAt(world, egg.x, egg.y);
    expect(egg.alive).toBe(false);
    expect(world.score).toBe(SCORE_EGG);
    expect(alive(world.largeBirds).length).toBe(0);
  });

  it('cracks before the hatch, then becomes a large bird at the same position', () => {
    const world = playingStage(2);
    world.player.invulnerable = 99999;
    runSeconds(world, IDLE, 3);
    const egg = alive(world.eggs)[0]!;
    for (const other of world.eggs) other.hatchTimer = 99999;
    egg.hatchTimer = EGG_CRACK_TIME + 0.5;
    runSeconds(world, IDLE, 0.4);
    expect(egg.state).toBe(EggState.Swaying);
    runSeconds(world, IDLE, 0.3);
    expect(egg.state).toBe(EggState.Cracking);
    expect(egg.alive).toBe(true);

    const enemies = countEnemies(world);
    let x = egg.x;
    let y = egg.y;
    while (egg.alive) {
      x = egg.x;
      y = egg.y;
      stepWorld(world, IDLE);
    }
    const birds = alive(world.largeBirds);
    expect(birds.length).toBe(1);
    expect(Math.hypot(birds[0]!.x - x, birds[0]!.y - y)).toBeLessThan(0.5);
    expect(countEnemies(world)).toBe(enemies);
  });

  it('hatches all eggs in time if no egg is shot', () => {
    const world = playingStage(2);
    world.player.invulnerable = 99999;
    runSeconds(world, IDLE, stage3.hatchTimeMax + 4);
    expect(alive(world.eggs).length).toBe(0);
    expect(alive(world.largeBirds).length).toBe(EGG_COUNT);
  });
});

describe('large bird hit zones', () => {
  it('finds the body, the left wing and the right wing', () => {
    const { bird } = worldWithBird();
    expect(largeBirdHitZone(bird, bird.x, bird.y, 0.08, 0.35)).toBe(HitZone.Body);
    expect(largeBirdHitZone(bird, bird.x - 1.1, bird.y, 0.08, 0.35)).toBe(HitZone.LeftWing);
    expect(largeBirdHitZone(bird, bird.x + 1.1, bird.y, 0.08, 0.35)).toBe(HitZone.RightWing);
    expect(largeBirdHitZone(bird, bird.x + 3, bird.y, 0.08, 0.35)).toBe(HitZone.None);
    expect(largeBirdHitZone(bird, bird.x, bird.y - 3, 0.08, 0.35)).toBe(HitZone.None);
  });

  it('has no wing zone while the wing is gone', () => {
    const { bird } = worldWithBird();
    bird.leftWingTimer = 1;
    expect(largeBirdHitZone(bird, bird.x - 1.1, bird.y, 0.08, 0.35)).toBe(HitZone.None);
    expect(largeBirdHitZone(bird, bird.x + 1.1, bird.y, 0.08, 0.35)).toBe(HitZone.RightWing);
    expect(largeBirdHitZone(bird, bird.x, bird.y, 0.08, 0.35)).toBe(HitZone.Body);
  });

  it('does not kill on a wing hit: the wing goes, with a small score', () => {
    const { world, bird } = worldWithBird();
    shootAt(world, bird.x - 1.1, bird.y);
    expect(bird.alive).toBe(true);
    expect(bird.leftWingTimer).toBeGreaterThan(WING_REGROW_TIME - 0.1);
    expect(bird.rightWingTimer).toBe(0);
    expect(world.score).toBe(SCORE_LARGE_BIRD_WING);
  });

  it('grows the wing back after WING_REGROW_TIME', () => {
    const { world, bird } = worldWithBird();
    shootAt(world, bird.x + 1.1, bird.y);
    runSeconds(world, IDLE, WING_REGROW_TIME - 0.2);
    expect(bird.rightWingTimer).toBeGreaterThan(0);
    runSeconds(world, IDLE, 0.3);
    expect(bird.rightWingTimer).toBe(0);
    expect(largeBirdHitZone(bird, bird.x + 1.1, bird.y, 0.08, 0.35)).toBe(HitZone.RightWing);
  });

  it('turns to the side of the missing wing', () => {
    const { world, bird } = worldWithBird();
    bird.dir = 1;
    shootAt(world, bird.x - 1.1, bird.y);
    const x = bird.x;
    runSeconds(world, IDLE, 0.5);
    expect(bird.dir).toBe(-1);
    expect(bird.x).toBeLessThan(x);
  });

  it('kills on a body hit: 300 during a swoop and 150 during a climb', () => {
    const swoop = worldWithBird();
    expect(swoop.bird.state).toBe(LargeBirdState.Swooping);
    shootAt(swoop.world, swoop.bird.x, swoop.bird.y);
    expect(swoop.bird.alive).toBe(false);
    expect(swoop.world.score).toBe(SCORE_LARGE_BIRD_SWOOP);
    expect(swoop.world.state).toBe(GameState.StageClear);

    const climb = worldWithBird();
    climb.bird.state = LargeBirdState.Climbing;
    climb.bird.toY = 10;
    shootAt(climb.world, climb.bird.x, climb.bird.y);
    expect(climb.bird.alive).toBe(false);
    expect(climb.world.score).toBe(SCORE_LARGE_BIRD_BODY);
  });
});

describe('large bird flight', () => {
  it('swoops down to the ship height and climbs again', () => {
    const { world, bird } = worldWithBird();
    let lowest = Infinity;
    let swoops = 0;
    let last = bird.state;
    for (let i = 0; i < 60 * 30; i++) {
      stepWorld(world, IDLE);
      lowest = Math.min(lowest, bird.y);
      if (bird.state !== last && bird.state === LargeBirdState.Swooping) swoops++;
      last = bird.state;
      expect(Math.abs(bird.x)).toBeLessThan(PLAYFIELD_W / 2);
    }
    expect(lowest).toBeLessThan(world.player.y + 1);
    expect(swoops).toBeGreaterThan(1);
  });

  it('destroys the ship when it touches it', () => {
    const { world, bird } = worldWithBird();
    world.player.invulnerable = 0;
    world.player.x = bird.x;
    bird.y = world.player.y + 0.5;
    bird.fromY = bird.y;
    bird.segT = 0;
    stepWorld(world, IDLE);
    expect(world.state).toBe(GameState.PlayerDeath);
    expect(bird.alive).toBe(true);
  });
});
