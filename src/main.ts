/**
 * Start-up. Wires the simulation, the view, the audio and the input.
 * Milestone M1: the fixed-step loop, the ship and its bullets.
 */
import { MAX_FRAME_TIME, SIM_STEP } from './config/tuning';
import { InputManager } from './input/actions';
import { createWorld, stepWorld } from './sim/world';
import { Starfield } from './view/effects/starfield';
import { GameView } from './view/gameView';
import { createPlayfieldFrame } from './view/playfieldFrame';
import { createView } from './view/renderer';
import './style.css';

async function start(): Promise<void> {
  const stage = document.getElementById('stage');
  const pauseLabel = document.getElementById('paused');
  if (!stage) throw new Error('Missing #stage element');

  const view = await createView(stage);
  const starfield = new Starfield(view.cameraDistance());
  view.scene.add(starfield.group);
  view.scene.add(createPlayfieldFrame());
  document.documentElement.dataset.backend = view.backendName;

  const world = createWorld(Date.now() >>> 0);
  const gameView = new GameView(view.scene);
  const input = new InputManager(window);

  let paused = false;
  let pauseHeld = false;
  const setPaused = (value: boolean): void => {
    paused = value;
    if (pauseLabel) pauseLabel.hidden = !value;
  };
  // Pause when the page is hidden. The player starts the game again.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setPaused(true);
  });

  if (import.meta.env.DEV) {
    (window as unknown as { hatchfire: unknown }).hatchfire = { world };
  }

  let last = performance.now();
  let accumulator = 0;

  const frame = (now: number): void => {
    requestAnimationFrame(frame);
    // Clamp the frame time so that a paused tab does not cause a jump.
    const dt = Math.min((now - last) / 1000, MAX_FRAME_TIME);
    last = now;
    if (document.hidden) return;

    const actions = input.poll();
    if (actions.pause && !pauseHeld) setPaused(!paused);
    pauseHeld = actions.pause;

    if (!paused) {
      accumulator += dt;
      while (accumulator >= SIM_STEP) {
        stepWorld(world, actions);
        accumulator -= SIM_STEP;
      }
      // No listeners yet. The audio and the effects will read the events here.
      world.events.clear();
      starfield.update(dt);
    }

    // Draw with interpolation between the last two simulation states.
    gameView.draw(world, accumulator / SIM_STEP, paused ? 0 : dt);
    view.render();
  };
  requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.getElementById('fatal');
  if (message) message.hidden = false;
});
