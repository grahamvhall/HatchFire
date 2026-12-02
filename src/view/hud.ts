/**
 * HUD and screens: plain HTML above the canvas.
 * It reads the world on each frame and changes the page only when a value changes.
 */
import { SHIELD_COOLDOWN, SHIELD_DURATION, STAGE_INTRO_TIME } from '../config/tuning';
import { GameState } from '../sim/stateMachine';
import type { World } from '../sim/world';

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id} element`);
  return found;
}

function formatScore(value: number): string {
  return value.toLocaleString('en-US');
}

export class Hud {
  private readonly score = element('hud-score');
  private readonly high = element('hud-high');
  private readonly lives = element('hud-lives');
  private readonly stage = element('hud-stage');
  private readonly bar = element('hud');
  private readonly shield = element('hud-shield');
  private readonly shieldFill = element('hud-shield-fill');
  private readonly banner = element('banner');
  private readonly title = element('screen-title');
  private readonly titleHigh = element('title-high');
  private readonly over = element('screen-over');
  private readonly overScore = element('over-score');
  private readonly overHigh = element('over-high');
  private readonly overNew = element('over-new');
  private readonly paused = element('paused');

  private lastScore = -1;
  private lastHigh = -1;
  private lastLives = -1;
  private lastStage = -1;
  private lastBanner = '';
  private lastShieldState = '';
  private lastShieldPercent = -1;
  private lastScreen = -1;
  /** High score at the start of the game, to show "new high score" at the end. */
  private highAtStart = 0;

  /** @param onPlay called when the player selects Play or Play again */
  constructor(onPlay: () => void) {
    element('button-play').addEventListener('click', onPlay);
    element('button-again').addEventListener('click', onPlay);
  }

  setPaused(paused: boolean): void {
    this.paused.hidden = !paused;
  }

  update(world: World): void {
    if (world.score !== this.lastScore) {
      this.lastScore = world.score;
      this.score.textContent = formatScore(world.score);
    }
    if (world.highScore !== this.lastHigh) {
      this.lastHigh = world.highScore;
      this.high.textContent = formatScore(world.highScore);
      this.titleHigh.textContent = formatScore(world.highScore);
    }
    if (world.lives !== this.lastLives) {
      this.lastLives = world.lives;
      // One mark for each ship in reserve. The ship in play is not counted.
      this.lives.textContent = '▲'.repeat(Math.max(0, Math.min(world.lives - 1, 8)));
      this.lives.setAttribute('aria-label', `Ships: ${world.lives}`);
    }
    if (world.stageNumber !== this.lastStage) {
      this.lastStage = world.stageNumber;
      this.stage.textContent = `STAGE ${world.stageNumber}`;
    }

    // Shield state: ready, on (the bar goes down), or cooldown (the bar fills).
    const player = world.player;
    let shieldState = 'ready';
    let fraction = 1;
    if (player.shieldTime > 0) {
      shieldState = 'on';
      fraction = player.shieldTime / SHIELD_DURATION;
    } else if (player.shieldCooldown > 0) {
      shieldState = 'cooldown';
      fraction = 1 - player.shieldCooldown / SHIELD_COOLDOWN;
    }
    const percent = Math.round(fraction * 100);
    if (percent !== this.lastShieldPercent) {
      this.lastShieldPercent = percent;
      this.shieldFill.style.width = `${percent}%`;
    }
    if (shieldState !== this.lastShieldState) {
      this.lastShieldState = shieldState;
      this.shield.dataset.state = shieldState;
      this.shield.setAttribute('aria-label', `Shield ${shieldState}`);
    }

    let banner = '';
    if (world.state === GameState.StageIntro && world.stateTime < STAGE_INTRO_TIME) {
      banner = `STAGE ${world.stageNumber}`;
    } else if (world.state === GameState.StageClear) {
      banner = 'STAGE CLEAR';
    }
    if (banner !== this.lastBanner) {
      this.lastBanner = banner;
      this.banner.textContent = banner;
      this.banner.hidden = banner === '';
    }

    if (world.state !== this.lastScreen) {
      if (world.state === GameState.StageIntro && this.lastScreen !== GameState.StageClear) {
        this.highAtStart = world.highScore;
      }
      this.lastScreen = world.state;
      this.title.hidden = world.state !== GameState.Title;
      this.over.hidden = world.state !== GameState.GameOver;
      this.bar.hidden = world.state === GameState.Title;
      if (world.state === GameState.GameOver) {
        this.overScore.textContent = formatScore(world.score);
        this.overHigh.textContent = formatScore(world.highScore);
        this.overNew.hidden = !(world.score > 0 && world.score > this.highAtStart);
      }
    }
  }
}
