/**
 * Draws the simulation state. It reads the world and never changes it.
 */
import { AmbientLight, DirectionalLight, type Scene } from 'three/webgpu';
import {
  PLAYER_BULLET_HALF_H,
  PLAYER_BULLET_HALF_W,
  PLAYER_MAX_BULLETS,
  PLAYER_SPEED,
} from '../config/tuning';
import type { World } from '../sim/world';
import { BulletMeshes } from './meshes/bullets';
import { createPlayerShip, type PlayerShipMesh } from './meshes/playerShip';

/** Bank angle of the ship at full speed, in radians. */
const SHIP_MAX_BANK = 0.6;
/** Rate at which the bank angle goes to its target, for each second. */
const SHIP_BANK_RATE = 12;
const PLAYER_BULLET_COLOR = 0xfff6c8;

export class GameView {
  private readonly ship: PlayerShipMesh;
  private readonly playerBullets: BulletMeshes;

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
  }

  /**
   * @param alpha interpolation factor between the last two simulation states (0 to 1)
   * @param dt frame time in seconds, for view-only animation
   */
  draw(world: World, alpha: number, dt: number): void {
    const player = world.player;
    this.ship.root.visible = player.alive;
    this.ship.root.position.set(player.prevX + (player.x - player.prevX) * alpha, player.y, 0);

    // The ship rolls into its direction of movement.
    const targetBank = (player.vx / PLAYER_SPEED) * SHIP_MAX_BANK;
    const bank = this.ship.bank;
    bank.rotation.y += (targetBank - bank.rotation.y) * Math.min(1, SHIP_BANK_RATE * dt);

    this.playerBullets.draw(world.playerBullets, alpha);
  }
}
