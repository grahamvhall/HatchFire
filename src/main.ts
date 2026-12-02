/**
 * Start-up. Wires the simulation, the view, the audio and the input.
 */
import { Synth } from './audio/synth';
import { HIT_STOP_TIME, MAX_FRAME_TIME, SIM_STEP } from './config/tuning';
import { InputManager } from './input/actions';
import {
  enterFullscreenPortrait,
  hapticsSupported,
  isTouchDevice,
  registerServiceWorker,
  requestTiltPermission,
  tiltNeedsPermission,
  tiltSupported,
  WakeLock,
} from './input/device';
import { playHaptic } from './input/haptics';
import { TiltInput } from './input/tilt';
import { loadSettings, saveSettings } from './settings';
import { EventType } from './sim/events';
import { GameState } from './sim/stateMachine';
import { createWorld, quitToTitle, startGame, stepWorld } from './sim/world';
import { DebugOverlay } from './view/debug';
import { Planet } from './view/effects/planet';
import { Starfield } from './view/effects/starfield';
import { GameView } from './view/gameView';
import { Hud } from './view/hud';
import { Menus } from './view/menus';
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

  const touchDevice = isTouchDevice();
  document.documentElement.classList.toggle('touch', touchDevice);

  const view = await createView(stage);
  const starfield = new Starfield(view.cameraDistance());
  view.scene.add(starfield.group);
  const planet = new Planet(view.cameraDistance());
  view.scene.add(planet.group);
  view.scene.add(createPlayfieldFrame());
  document.documentElement.dataset.backend = view.backendName;

  const world = createWorld(Date.now() >>> 0, loadHighScore());
  const gameView = new GameView(view.scene);
  const input = new InputManager(window, stage);
  const wakeLock = new WakeLock();

  // Settings and tilt control. Touch control always works, so a device with
  // no sensor, or a refused permission, needs no other fallback.
  const settings = loadSettings();
  const tilt = new TiltInput();
  input.add(tilt);
  const synth = new Synth();
  // Browsers permit audio only after a user gesture: create it on the first press.
  const unlockAudio = (): void => synth.unlock();
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  const applySettings = (): void => {
    synth.setEnabled(settings.sound);
    tilt.sensitivity = settings.tiltSensitivity;
    if (settings.control !== 'tilt') tilt.enabled = false;
  };
  const menus = new Menus(
    settings,
    { touchDevice, tiltSupported: tiltSupported(), hapticsSupported: hapticsSupported() },
    {
      onChange: () => {
        applySettings();
        saveSettings(settings);
      },
      onEnableTilt: async () => {
        const granted = await requestTiltPermission();
        tilt.enabled = granted;
        if (granted) tilt.start();
        return granted;
      },
      onRecalibrate: () => tilt.calibrate(),
    },
  );
  applySettings();
  // Tilt was selected on an earlier visit. Where the browser needs no
  // permission step, start the sensor now. On iOS the title screen shows
  // the "Enable tilt control" button.
  if (touchDevice && settings.control === 'tilt' && tiltSupported() && !tiltNeedsPermission()) {
    tilt.enabled = true;
    tilt.start();
    menus.setTiltReady(true);
  }

  const inGame = (): boolean =>
    world.state !== GameState.Title && world.state !== GameState.GameOver;

  let paused = false;
  let pauseHeld = false;
  const setPaused = (value: boolean): void => {
    // Pause can interrupt a game only. It has no effect on the title screen.
    paused = value && inGame();
    hud.setPaused(paused);
    synth.setSuspended(paused || document.hidden);
    if (paused) input.touch.reset();
  };

  // A press of Play or Play again is given to the simulation as one step of fire.
  let playRequested = false;
  const hud = new Hud(
    {
      onPlay: () => {
        playRequested = true;
        if (touchDevice) void enterFullscreenPortrait();
      },
      onPause: () => setPaused(true),
      onResume: () => setPaused(false),
      onQuit: () => {
        setPaused(false);
        quitToTitle(world);
      },
    },
    touchDevice,
  );
  input.touch.bindShieldButton(hud.shieldButton);

  // Debug overlay: key F3, or a four-finger tap. Its menu can start any stage.
  const debug = new DebugOverlay(stage, (stageIndex, cycle) => {
    setPaused(false);
    startGame(world, stageIndex, cycle);
  });

  // Pause when the page is hidden. The player starts the game again.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setPaused(true);
      synth.setSuspended(true);
    } else {
      wakeLock.refresh();
      synth.setSuspended(paused);
    }
  });
  // Pause when a phone is turned to landscape: the "Rotate your device" overlay is shown.
  const landscape = matchMedia(
    '(orientation: landscape) and (pointer: coarse) and (max-height: 540px)',
  );
  landscape.addEventListener('change', () => {
    if (landscape.matches) setPaused(true);
  });

  if (import.meta.env.DEV) {
    (window as unknown as { hatchfire: unknown }).hatchfire = { world, startGame, tilt, view };
  } else {
    registerServiceWorker();
  }

  // With ?quality=fixed in the address, the quality level does not go down (for tests).
  const autoQuality = new URLSearchParams(location.search).get('quality') !== 'fixed';
  let slowTime = 0;
  let hitStop = 0;

  let last = performance.now();
  let accumulator = 0;
  let savedHighScore = world.highScore;

  const frame = (now: number): void => {
    requestAnimationFrame(frame);
    // Clamp the frame time so that a paused tab does not cause a jump.
    const realDt = (now - last) / 1000;
    const dt = Math.min(realDt, MAX_FRAME_TIME);
    last = now;
    if (document.hidden) return;

    // With tilt control, fire is automatic during a game.
    tilt.autoFire = inGame() && !paused;
    const actions = input.poll();
    if (actions.pause && !pauseHeld) setPaused(!paused);
    pauseHeld = actions.pause;

    if (!paused) {
      // Hit-stop: the simulation waits for a short time, and the view continues.
      if (hitStop > 0) hitStop -= dt;
      else accumulator += dt;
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
        if (!event) continue;
        gameView.onEvent(event);
        synth.onEvent(event);
        if (settings.haptics) playHaptic(event);
        switch (event.type) {
          case EventType.PlayerHit:
            view.shake(0.3, 0.5);
            break;
          case EventType.LargeBirdKilled:
            view.shake(0.14, 0.2);
            hitStop = HIT_STOP_TIME;
            break;
          case EventType.FortressCellDestroyed:
            view.shake(0.06, 0.1);
            break;
          case EventType.FortressReached:
            view.shake(0.3, 0.6);
            break;
          case EventType.FortressDestroyed:
            view.shake(0.36, 1.6);
            hitStop = HIT_STOP_TIME;
            break;
          default:
            break;
        }
        // Record the neutral tilt angle when a stage starts.
        if (event.type === EventType.StageIntro) tilt.calibrate();
      }
      world.events.clear();
      starfield.update(dt);
      planet.update(dt);

      if (world.state === GameState.GameOver && world.highScore > savedHighScore) {
        savedHighScore = world.highScore;
        saveHighScore(savedHighScore);
      }
    }
    synth.update(inGame() && !paused, world.cycle);

    // If the frame time is more than 20 ms for 2 seconds, go down one quality level.
    if (autoQuality && !paused) {
      slowTime = dt > 0.02 ? slowTime + dt : 0;
      if (slowTime > 2) {
        slowTime = 0;
        view.lowerQuality();
      }
    }

    // The screen stays on during play.
    wakeLock.set(inGame() && !paused);

    // Tilt parallax: a view effect only.
    view.setParallax(tilt.parallaxX(), tilt.parallaxY());
    starfield.setParallax(tilt.parallaxX(), tilt.parallaxY());
    // The camera moves a small distance with the ship, which gives depth against the stars.
    view.follow(inGame() ? world.player.x : 0);

    // Draw with interpolation between the last two simulation states.
    gameView.draw(world, accumulator / SIM_STEP, paused ? 0 : dt);
    hud.update(world);
    debug.update(realDt, world, view, tilt);
    view.render(paused ? 0 : dt);
  };
  requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.getElementById('fatal');
  if (message) message.hidden = false;
});
