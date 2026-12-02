/**
 * Debug overlay (key F3, or a four-finger tap): the frame time, the entity
 * counts and the raw and filtered tilt values. Its menu can start any stage.
 */
import { STAGES_PER_CYCLE } from '../config/stages';
import type { TiltInput } from '../input/tilt';
import type { World } from '../sim/world';
import type { View } from './renderer';

const STATE_NAMES = ['Title', 'StageIntro', 'Playing', 'PlayerDeath', 'StageClear', 'GameOver'];
/** The text is updated at this interval, in seconds. */
const UPDATE_INTERVAL = 0.25;

function countAlive(pool: readonly { alive: boolean }[]): number {
  let n = 0;
  for (let i = 0; i < pool.length; i++) if (pool[i]!.alive) n++;
  return n;
}

export class DebugOverlay {
  private readonly root: HTMLElement;
  private readonly text: HTMLElement;
  private visible = false;
  private elapsed = 0;
  private frames = 0;
  private worst = 0;

  /** @param onStartStage called with a stage index (0 to 4) and a cycle number */
  constructor(parent: HTMLElement, onStartStage: (stage: number, cycle: number) => void) {
    this.root = document.createElement('div');
    this.root.className = 'debug';
    this.root.hidden = true;
    this.text = document.createElement('pre');
    this.root.appendChild(this.text);

    const menu = document.createElement('div');
    menu.className = 'debug-menu';
    for (let cycle = 0; cycle < 2; cycle++) {
      for (let stage = 0; stage < STAGES_PER_CYCLE; stage++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = cycle === 0 ? `Stage ${stage + 1}` : `C2 S${stage + 1}`;
        button.addEventListener('click', () => {
          onStartStage(stage, cycle);
          button.blur();
        });
        menu.appendChild(button);
      }
    }
    this.root.appendChild(menu);
    parent.appendChild(this.root);

    window.addEventListener('keydown', (event) => {
      if (event.code !== 'F3') return;
      event.preventDefault();
      this.toggle();
    });
    window.addEventListener('touchstart', (event) => {
      if (event.touches.length === 4) this.toggle();
    });
  }

  toggle(): void {
    this.visible = !this.visible;
    this.root.hidden = !this.visible;
  }

  /** @param dt real frame time in seconds */
  update(dt: number, world: World, view: View, tilt: TiltInput): void {
    if (!this.visible) return;
    this.elapsed += dt;
    this.frames++;
    this.worst = Math.max(this.worst, dt);
    if (this.elapsed < UPDATE_INTERVAL) return;

    const average = (this.elapsed / this.frames) * 1000;
    const playerBullets = countAlive(world.playerBullets);
    const enemyBullets = countAlive(world.enemyBullets);
    this.text.textContent = [
      `frame ${average.toFixed(1)} ms (worst ${(this.worst * 1000).toFixed(1)})  ${(1000 / average).toFixed(0)} fps`,
      `${view.backendName}  quality ${view.quality()}  ratio ${view.renderer.getPixelRatio()}`,
      `state ${STATE_NAMES[world.state] ?? world.state}  stage ${world.stage + 1}  cycle ${world.cycle}  x${world.difficulty.toFixed(2)}`,
      `birds ${countAlive(world.birds)}  eggs ${countAlive(world.eggs)}  large ${countAlive(world.largeBirds)}  fortress ${world.fortress.alive ? 1 : 0}`,
      `bullets ${playerBullets} / ${enemyBullets}  tick ${world.tick}`,
      `tilt raw ${tilt.rawRoll.toFixed(1)}  filtered ${tilt.filteredRoll.toFixed(1)}  neutral ${tilt.neutralRoll.toFixed(1)}  ${tilt.active ? 'on' : 'off'}`,
    ].join('\n');
    this.elapsed = 0;
    this.frames = 0;
    this.worst = 0;
  }
}
