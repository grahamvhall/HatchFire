/**
 * Draws the simulation state. It reads the world and never changes it.
 */
import { AmbientLight, DirectionalLight, type Scene } from 'three/webgpu';
import {
  ENEMY_BULLET_HALF_H,
  ENEMY_BULLET_HALF_W,
  ENEMY_MAX_BULLETS,
  MAX_SMALL_BIRDS,
  PLAYER_BULLET_HALF_H,
  PLAYER_BULLET_HALF_W,
  PLAYER_MAX_BULLETS,
  PLAYER_SPEED,
} from '../config/tuning';
import { EventType, type GameEvent } from '../sim/events';
import { GameState } from '../sim/stateMachine';
import type { World } from '../sim/world';
import { Particles } from './effects/particles';
import { ShieldMesh } from './effects/shield';
import { BulletMeshes } from './meshes/bullets';
import { createPlayerShip, type PlayerShipMesh } from './meshes/playerShip';
import { SmallBirdMeshes } from './meshes/smallBirds';

/** Bank angle of the ship at full speed, in radians. */
const SHIP_MAX_BANK = 0.6;
/** Rate at which the bank angle goes to its target, for each second. */
const SHIP_BANK_RATE = 12;
/** Blinks for each second while the ship is invulnerable. */
const SHIP_BLINK_RATE = 9;

const PLAYER_BULLET_COLOR = 0xfff6c8;
const ENEMY_BULLET_COLOR = 0xff7a2e;
const SMALL_BIRD_BURST_COLOR = 0xff6fa8;
const PLAYER_BURST_COLOR = 0x8fe4ff;
const PLAYER_BURST_COLOR_2 = 0xffffff;
const SHIELD_BURST_COLOR = 0x7fe9ff;

export class GameView {
  private readonly ship: PlayerShipMesh;
  private readonly playerBullets: BulletMeshes;
  private readonly enemyBullets: BulletMeshes;
  private readonly smallBirds: SmallBirdMeshes;
  private readonly particles: Particles;
  private readonly shield: ShieldMesh;

  constructor(scene: Scene) {
    scene.add(new AmbientLight(0x8fa8ff, 0.9));
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(-4, -6, 10);
    scene.add(key);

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

    this.particles = new Particles();
    scene.add(this.particles.mesh);

    this.shield = new ShieldMesh();
    scene.add(this.shield.mesh);
  }

  /** Start the effect for one simulation event. */
  onEvent(event: GameEvent): void {
    switch (event.type) {
      case EventType.EnemyKilled:
        this.particles.burst(event.x, event.y, SMALL_BIRD_BURST_COLOR, 14, 7, 0.55);
        break;
      case EventType.PlayerHit:
        this.particles.burst(event.x, event.y, PLAYER_BURST_COLOR, 40, 11, 1.1);
        this.particles.burst(event.x, event.y, PLAYER_BURST_COLOR_2, 20, 6, 0.8);
        break;
      case EventType.ShieldBlock:
        this.particles.burst(event.x, event.y, SHIELD_BURST_COLOR, 6, 5, 0.3);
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
    this.ship.root.position.set(player.prevX + (player.x - player.prevX) * alpha, player.y, 0);

    // The ship rolls into its direction of movement.
    const targetBank = (player.vx / PLAYER_SPEED) * SHIP_MAX_BANK;
    const bank = this.ship.bank;
    bank.rotation.y += (targetBank - bank.rotation.y) * Math.min(1, SHIP_BANK_RATE * dt);

    this.playerBullets.draw(world.playerBullets, alpha);
    this.enemyBullets.draw(world.enemyBullets, alpha);
    this.smallBirds.draw(world.birds, alpha, dt);
    this.particles.update(dt);
    this.shield.draw(
      this.ship.root.position.x,
      player.y,
      inGame && player.alive ? player.shieldTime : 0,
      dt,
    );
  }
}
