/**
 * Start-up. Wires the simulation, the view, the audio and the input.
 * Milestone M0: the empty playfield with the starfield.
 */
import { MAX_FRAME_TIME } from './config/tuning';
import { Starfield } from './view/effects/starfield';
import { createPlayfieldFrame } from './view/playfieldFrame';
import { createView } from './view/renderer';
import './style.css';

async function start(): Promise<void> {
  const stage = document.getElementById('stage');
  if (!stage) throw new Error('Missing #stage element');

  const view = await createView(stage);
  const starfield = new Starfield(view.cameraDistance());
  view.scene.add(starfield.group);
  view.scene.add(createPlayfieldFrame());
  document.documentElement.dataset.backend = view.backendName;

  let last = performance.now();
  const frame = (now: number): void => {
    // Clamp the frame time so that a paused tab does not cause a jump.
    const dt = Math.min((now - last) / 1000, MAX_FRAME_TIME);
    last = now;
    if (!document.hidden) {
      starfield.update(dt);
      view.render();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.getElementById('fatal');
  if (message) message.hidden = false;
});
