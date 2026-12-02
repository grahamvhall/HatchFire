/**
 * Draws the simulation state. It reads the world and never changes it.
 */
import { AmbientLight, DirectionalLight, type Scene } from 'three/webgpu';
import {
  EGG_COUNT,
  ENEMY_BULLET_HALF_H,
  ENEMY_BULLET_HALF_W,
  ENEMY_MAX_BULLETS,
  MAX_SMALL_BIRDS,
  PLAYER_BULLET_HALF_H,
  PLAYER_BULLET_HALF_W,
  PLAYER_MAX_BULLETS,
  PLAYER_SPEED,
  SCORE_EGG,
} from '../config/tuning';
import { EventType, type GameEvent } from '../sim/events';
import { GameState } from '../sim/stateMachine';
import type { World } from '../sim/world';
import { Debris } from './effects/debris';
import { Particles } from './effects/particles';
import { ShieldMesh } from './effects/shield';
import { BulletMeshes } from './meshes/bullets';
import { EggMeshes } from './meshes/eggs';
import { FortressMesh } from './meshes/fortress';
import { LargeBirdMeshes } from './meshes/largeBirds';
import { createPlayerShip, type PlayerShipMesh } from './meshes/playerShip';
import { SmallBirdMeshes } from './meshes/smallBirds';

/** Bank angle of the ship at full speed, in radians. */
const SHIP_MAX_BANK = 0.85;
/** The ship turns its nose a small angle into its direction of movement. */
const SHIP_MAX_YAW = 0.16;
/** The ship moves a small distance up and down out of the playfield plane. */
const SHIP_HOVER = 0.08;
/** Rate at which the bank angle goes to its target, for each second. */
const SHIP_BANK_RATE = 12;
/** Blinks for each second while the ship is invulnerable. */
const SHIP_BLINK_RATE = 9;

const PLAYER_BULLET_COLOR = 0xfff6c8;
const ENEMY_BULLET_COLOR = 0xff7a2e;
const SMALL_BIRD_BURST_COLOR = 0xff6fa8;
const EGG_BURST_COLOR = 0xffe7a3;
const LARGE_BIRD_BURST_COLOR = 0xb49bff;
const FORTRESS_CELL_BURST_COLOR = 0x5dffc0;
const FORTRESS_BURST_COLORS = [0x5dffc0, 0xffc94a, 0xffffff, 0xff8a3c];
const PLAYER_BURST_COLOR = 0x8fe4ff;
const PLAYER_BURST_COLOR_2 = 0xffffff;
const SHIELD_BURST_COLOR = 0x7fe9ff;

export class GameView {
  private readonly ship: PlayerShipMesh;
  private readonly playerBullets: BulletMeshes;
  private readonly enemyBullets: BulletMeshes;
  private readonly smallBirds: SmallBirdMeshes;
  private readonly eggs: EggMeshes;
  private readonly largeBirds: LargeBirdMeshes;
  private readonly fortress: FortressMesh;
  private readonly particles: Particles;
  private readonly debris: Debris;
  private time = 0;
  private readonly shield: ShieldMesh;

  constructor(scene: Scene) {
    scene.add(new AmbientLight(0x8fa8ff, 0.9));
    const key = new DirectionalLight(0xffffff, 1.9);
    key.position.set(-4, -6, 10);
    scene.add(key);
    // A coloured light from behind and above gives the facets a bright edge.
    const rim = new DirectionalLight(0xff8fd8, 1.4);
    rim.position.set(6, 9, -3);
    scene.add(rim);
    const fill = new DirectionalLight(0x4fd0ff, 0.4);
    fill.position.set(8, -2, 6);
    scene.add(fill);

    this.ship = createPlayerShip();
    scene.add(this.ship.root);

    this.playerBullets = new BulletMeshes(
      PLAYER_MAX_BULLETS,
      PLAYER_BULLET_HALF_W,
      PLAYER_BULLET_HALF_H,
      PLAYER_BULLET_COLOR,
    );
    scene.add(this.playerBullets.mesh);

    this.enemyBullets = new BulletMeshes(
      ENEMY_MAX_BULLETS,
      ENEMY_BULLET_HALF_W,
      ENEMY_BULLET_HALF_H,
      ENEMY_BULLET_COLOR,
    );
    scene.add(this.enemyBullets.mesh);

    this.smallBirds = new SmallBirdMeshes(MAX_SMALL_BIRDS);
    scene.add(this.smallBirds.group);

    this.eggs = new EggMeshes(EGG_COUNT);
    scene.add(this.eggs.group);

    this.largeBirds = new LargeBirdMeshes(EGG_COUNT);
    scene.add(this.largeBirds.group);

    this.fortress = new FortressMesh();
    scene.add(this.fortress.group);

    this.particles = new Particles();
    scene.add(this.particles.mesh);

    this.debris = new Debris();
    scene.add(this.debris.mesh);

    this.shield = new ShieldMesh();
    scene.add(this.shield.mesh);
  }

  /** Start the effect for one simulation event. */
  onEvent(event: GameEvent): void {
    const { x, y } = event;
    switch (event.type) {
      case EventType.EnemyKilled: {
        // 50 points is an egg. The other values are small birds.
        const color = event.value === SCORE_EGG ? EGG_BURST_COLOR : SMALL_BIRD_BURST_COLOR;
        this.particles.burst(x, y, color, 12, 7, 0.55);
        this.debris.burst(x, y, color, 5, 6, 0.8);
        break;
      }
      case EventType.PlayerHit:
        this.particles.burst(x, y, PLAYER_BURST_COLOR, 40, 11, 1.1);
        this.particles.burst(x, y, PLAYER_BURST_COLOR_2, 20, 6, 0.8);
        this.debris.burst(x, y, PLAYER_BURST_COLOR, 16, 8, 1.3);
        break;
      case EventType.EggHatched:
        this.particles.burst(x, y, EGG_BURST_COLOR, 14, 6, 0.6);
        this.debris.burst(x, y, EGG_BURST_COLOR, 8, 5, 0.9);
        break;
      case EventType.WingHit:
        this.particles.burst(x, y, LARGE_BIRD_BURST_COLOR, 8, 6, 0.45);
        this.debris.burst(x, y, LARGE_BIRD_BURST_COLOR, 4, 5, 0.7);
        break;
      case EventType.LargeBirdKilled:
        this.particles.burst(x, y, LARGE_BIRD_BURST_COLOR, 30, 10, 0.9);
        this.particles.burst(x, y, 0xffffff, 12, 5, 0.6);
        this.debris.burst(x, y, LARGE_BIRD_BURST_COLOR, 14, 8, 1.2);
        break;
      case EventType.FortressCellDestroyed:
        this.particles.burst(x, y, FORTRESS_CELL_BURST_COLOR, 6, 5, 0.45);
        this.debris.burst(x, y, FORTRESS_CELL_BURST_COLOR, 3, 5, 0.8);
        break;
      case EventType.FortressDestroyed:
        // The fortress breaks apart: bursts and shards across its full width.
        for (let i = 0; i < 12; i++) {
          const bx = x + (i / 11 - 0.5) * 12;
          const color = FORTRESS_BURST_COLORS[i % FORTRESS_BURST_COLORS.length]!;
          this.particles.burst(bx, y - 1.2, color, 18, 12, 1.6);
          this.debris.burst(bx, y - 1.2, color, 7, 9, 2.2);
        }
        this.particles.burst(x, y, 0xffffff, 50, 16, 1.8);
        break;
      case EventType.ShieldBlock:
        this.particles.burst(x, y, SHIELD_BURST_COLOR, 6, 5, 0.3);
        break;
      default:
        break;
    }
  }

  /**
   * @param alpha interpolation factor between the last two simulation states (0 to 1)
   * @param dt frame time in seconds, for view-only animation (0 while paused)
   */
  draw(world: World, alpha: number, dt: number): void {
    const player = world.player;
    const inGame = world.state !== GameState.Title && world.state !== GameState.GameOver;
    const blinkOff =
      player.invulnerable > 0 && Math.floor(player.invulnerable * SHIP_BLINK_RATE) % 2 === 1;
    this.ship.root.visible = inGame && player.alive && !blinkOff;
    this.time += dt;
    this.ship.root.position.set(
      player.prevX + (player.x - player.prevX) * alpha,
      player.y,
      Math.sin(this.time * 2.4) * SHIP_HOVER,
    );

    // The ship rolls and turns its nose into its direction of movement.
    const speed = player.vx / PLAYER_SPEED;
    const bank = this.ship.bank;
    const rate = Math.min(1, SHIP_BANK_RATE * dt);
    bank.rotation.y += (speed * SHIP_MAX_BANK - bank.rotation.y) * rate;
    bank.rotation.z += (-speed * SHIP_MAX_YAW - bank.rotation.z) * rate;
    // The engine flame flickers.
    this.ship.flame.scale.set(1, 1.2 + 0.6 * Math.sin(this.time * 31), 1);

    this.playerBullets.draw(world.playerBullets, alpha);
    this.enemyBullets.draw(world.enemyBullets, alpha);
    this.smallBirds.draw(world.birds, alpha, dt);
    this.eggs.draw(world.eggs, alpha, dt);
    this.largeBirds.draw(world.largeBirds, alpha, dt);
    this.fortress.draw(world.fortress, alpha, dt);
    this.particles.update(dt);
    this.debris.update(dt);
    this.shield.draw(
      this.ship.root.position.x,
      player.y,
      inGame && player.alive ? player.shieldTime : 0,
      dt,
    );
  }
}
