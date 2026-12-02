/**
 * Start-up. Wires the simulation, the view, the audio and the input.
 */
import { MAX_FRAME_TIME, SIM_STEP } from './config/tuning';
import { InputManager } from './input/actions';
import { GameState } from './sim/stateMachine';
import { createWorld, startGame, stepWorld } from './sim/world';
import { Starfield } from './view/effects/starfield';
import { GameView } from './view/gameView';
import { Hud } from './view/hud';
import { createPlayfieldFrame } from './view/playfieldFrame';
import { createView } from './view/renderer';
import './style.css';

const HIGH_SCORE_KEY = 'hatchfire.highScore';

function loadHighScore(): number {
  try {
    const value = Number(localStorage.getItem(HIGH_SCORE_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    // Storage can be off (private mode). The game continues with no saved score.
    return 0;
  }
}

function saveHighScore(value: number): void {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(value));
  } catch {
    // See loadHighScore.
  }
}

async function start(): Promise<void> {
  const stage = document.getElementById('stage');
  if (!stage) throw new Error('Missing #stage element');

  const view = await createView(stage);
  const starfield = new Starfield(view.cameraDistance());
  view.scene.add(starfield.group);
  view.scene.add(createPlayfieldFrame());
  document.documentElement.dataset.backend = view.backendName;

  const world = createWorld(Date.now() >>> 0, loadHighScore());
  const gameView = new GameView(view.scene);
  const input = new InputManager(window);

  // A press of Play or Play again is given to the simulation as one step of fire.
  let playRequested = false;
  const hud = new Hud(() => {
    playRequested = true;
  });

  let paused = false;
  let pauseHeld = false;
  const setPaused = (value: boolean): void => {
    // Pause can interrupt a game only. It has no effect on the title screen.
    const canPause = world.state !== GameState.Title && world.state !== GameState.GameOver;
    paused = value && canPause;
    hud.setPaused(paused);
  };
  // Pause when the page is hidden. The player starts the game again.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setPaused(true);
  });

  if (import.meta.env.DEV) {
    (window as unknown as { hatchfire: unknown }).hatchfire = { world, startGame };
  }

  let last = performance.now();
  let accumulator = 0;
  let savedHighScore = world.highScore;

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
        if (playRequested) {
          // Clear the held flag, so that the simulation sees this step as a press of fire.
          world.fireHeld = false;
          actions.fire = true;
          playRequested = false;
        }
        stepWorld(world, actions);
        accumulator -= SIM_STEP;
      }

      for (let i = 0; i < world.events.length; i++) {
        const event = world.events.at(i);
        if (event) gameView.onEvent(event);
      }
      world.events.clear();
      starfield.update(dt);

      if (world.state === GameState.GameOver && world.highScore > savedHighScore) {
        savedHighScore = world.highScore;
        saveHighScore(savedHighScore);
      }
    }

    // Draw with interpolation between the last two simulation states.
    gameView.draw(world, accumulator / SIM_STEP, paused ? 0 : dt);
    hud.update(world);
    view.render();
  };
  requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.getElementById('fatal');
  if (message) message.hidden = false;
});
