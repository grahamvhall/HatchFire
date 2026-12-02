/**
 * Audio: all sounds are synthesised in code with the Web Audio API
 * (oscillators and noise with envelopes). There are no audio files.
 * The music is a simple original loop. Its tempo increases with the cycle.
 *
 * The audio listens to simulation events. It never changes the simulation.
 */
import { EventType, type GameEvent } from '../sim/events';

const MASTER_GAIN = 0.5;
const MUSIC_GAIN = 0.16;
const MUSIC_BASE_TEMPO = 104;
/** Tempo increase for each completed cycle, and its upper limit. */
const MUSIC_TEMPO_STEP = 0.08;
const MUSIC_TEMPO_MAX = 1.5;
/** The music is scheduled this time ahead of the audio clock. */
const SCHEDULE_AHEAD = 0.2;

// The music loop: 16 steps of a bass line and a lead line. 0 is a rest.
// Notes are in semitones above A1 (55 Hz). The loop is original.
const BASS = [1, 0, 1, 0, 4, 0, 1, 0, 8, 0, 8, 0, 6, 0, 4, 6];
const LEAD = [25, 0, 28, 32, 0, 28, 25, 0, 33, 0, 32, 28, 30, 0, 28, 0];

function noteFrequency(semitone: number): number {
  return 55 * Math.pow(2, (semitone - 1) / 12);
}

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private musicOn = false;
  private musicStep = 0;
  private nextStepTime = 0;
  private tempoFactor = 1;

  /**
   * Create the AudioContext. Browsers permit this only after a user gesture,
   * so the game calls it on the first press of a key or the screen.
   */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      const ctx = new AudioContextClass();
      const master = ctx.createGain();
      master.gain.value = this.enabled ? MASTER_GAIN : 0;
      master.connect(ctx.destination);
      const musicGain = ctx.createGain();
      musicGain.gain.value = MUSIC_GAIN;
      musicGain.connect(master);

      // One second of white noise, used for all noise sounds.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      this.ctx = ctx;
      this.master = master;
      this.musicGain = musicGain;
      this.noiseBuffer = buffer;
    } catch {
      // No audio on this device. The game continues with no sound.
    }
  }

  /** Sound on or off (the setting). */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(enabled ? MASTER_GAIN : 0, this.ctx.currentTime, 0.02);
    }
  }

  /** Suspend the audio clock while the game is paused or the page is hidden. */
  setSuspended(suspended: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (suspended && ctx.state === 'running') void ctx.suspend();
    else if (!suspended && ctx.state === 'suspended') void ctx.resume();
  }

  /**
   * Call on each frame. It schedules the next steps of the music loop.
   * @param playing true during a game
   * @param cycle number of completed cycles, for the tempo
   */
  update(playing: boolean, cycle: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.tempoFactor = Math.min(MUSIC_TEMPO_MAX, 1 + cycle * MUSIC_TEMPO_STEP);
    if (!playing) {
      this.musicOn = false;
      return;
    }
    if (!this.musicOn) {
      this.musicOn = true;
      this.musicStep = 0;
      this.nextStepTime = ctx.currentTime + 0.05;
    }
    // If the clock was suspended for a long time, do not play the steps that were missed.
    if (this.nextStepTime < ctx.currentTime) this.nextStepTime = ctx.currentTime + 0.02;
    const stepTime = 60 / (MUSIC_BASE_TEMPO * this.tempoFactor) / 2;
    while (this.nextStepTime < ctx.currentTime + SCHEDULE_AHEAD) {
      const index = this.musicStep % BASS.length;
      const bass = BASS[index]!;
      const lead = LEAD[index]!;
      const at = this.nextStepTime - ctx.currentTime;
      if (bass > 0) {
        this.tone(
          'triangle',
          noteFrequency(bass),
          noteFrequency(bass),
          stepTime * 1.6,
          0.9,
          at,
          true,
        );
      }
      if (lead > 0) {
        this.tone(
          'square',
          noteFrequency(lead),
          noteFrequency(lead),
          stepTime * 0.8,
          0.22,
          at,
          true,
        );
      }
      this.musicStep++;
      this.nextStepTime += stepTime;
    }
  }

  /**
   * One oscillator with a pitch slide and a short envelope.
   * @param delay seconds from now
   */
  private tone(
    type: OscillatorType,
    from: number,
    to: number,
    duration: number,
    gain: number,
    delay = 0,
    music = false,
  ): void {
    const ctx = this.ctx;
    const out = music ? this.musicGain : this.master;
    if (!ctx || !out || ctx.state !== 'running') return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env).connect(out);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** Filtered white noise with a decay envelope. */
  private noise(duration: number, gain: number, from: number, to: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuffer || ctx.state !== 'running') return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, start);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(env).connect(this.master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  /** Play the sound for one simulation event. Each event type has a sound. */
  onEvent(event: GameEvent): void {
    switch (event.type) {
      case EventType.GameStarted:
        this.tone('square', 330, 330, 0.09, 0.2);
        this.tone('square', 494, 494, 0.09, 0.2, 0.1);
        this.tone('square', 659, 659, 0.16, 0.2, 0.2);
        break;
      case EventType.StageIntro:
        this.tone('triangle', 392, 392, 0.12, 0.3);
        this.tone('triangle', 523, 523, 0.12, 0.3, 0.14);
        this.tone('triangle', 784, 784, 0.25, 0.3, 0.28);
        break;
      case EventType.StageCleared:
        for (let i = 0; i < 5; i++) {
          this.tone('square', 440 * Math.pow(2, (i * 3) / 12), 0, 0.1, 0.18, i * 0.08);
        }
        break;
      case EventType.PlayerFired:
        this.tone('square', 980, 420, 0.07, 0.12);
        break;
      case EventType.PlayerHit:
        this.noise(0.9, 0.7, 3000, 80);
        this.tone('sawtooth', 320, 36, 0.8, 0.4);
        break;
      case EventType.PlayerRespawned:
        this.tone('sine', 300, 900, 0.3, 0.25);
        break;
      case EventType.EnemyKilled:
        this.noise(0.14, 0.35, 5000, 400);
        this.tone('square', 700, 140, 0.13, 0.16);
        break;
      case EventType.EnemyFired:
        this.tone('triangle', 330, 150, 0.1, 0.14);
        break;
      case EventType.DiveStarted:
        this.tone('sine', 520, 1100, 0.16, 0.1);
        this.tone('sine', 1100, 380, 0.22, 0.1, 0.16);
        break;
      case EventType.ExtraLife:
        this.tone('square', 880, 880, 0.1, 0.22);
        this.tone('square', 1175, 1175, 0.1, 0.22, 0.11);
        this.tone('square', 1568, 1568, 0.22, 0.22, 0.22);
        break;
      case EventType.EggHatched:
        this.noise(0.08, 0.3, 7000, 2000);
        this.tone('sawtooth', 180, 620, 0.25, 0.16, 0.05);
        break;
      case EventType.WingHit:
        this.noise(0.1, 0.25, 2500, 600);
        this.tone('triangle', 500, 260, 0.1, 0.18);
        break;
      case EventType.LargeBirdKilled:
        this.noise(0.4, 0.55, 4000, 120);
        this.tone('sawtooth', 440, 55, 0.4, 0.26);
        break;
      case EventType.FortressCellDestroyed:
        this.tone('square', 1300, 520, 0.05, 0.13);
        this.noise(0.05, 0.14, 6000, 1500);
        break;
      case EventType.FortressDestroyed:
        this.noise(2.0, 0.9, 5000, 40);
        this.tone('sawtooth', 220, 28, 1.8, 0.4);
        for (let i = 0; i < 6; i++) this.noise(0.25, 0.4, 3000, 200, 0.2 + i * 0.22);
        break;
      case EventType.FortressReached:
        this.tone('sawtooth', 220, 220, 0.14, 0.3);
        this.tone('sawtooth', 165, 165, 0.14, 0.3, 0.16);
        this.tone('sawtooth', 220, 220, 0.14, 0.3, 0.32);
        break;
      case EventType.ShieldOn:
        this.tone('sine', 180, 760, 0.28, 0.3);
        this.tone('triangle', 360, 1520, 0.28, 0.1);
        break;
      case EventType.ShieldOff:
        this.tone('sine', 700, 170, 0.25, 0.22);
        break;
      case EventType.ShieldBlock:
        this.tone('sine', 1500, 900, 0.06, 0.2);
        break;
      case EventType.GameOver:
        this.tone('triangle', 392, 392, 0.22, 0.3);
        this.tone('triangle', 330, 330, 0.22, 0.3, 0.25);
        this.tone('triangle', 262, 262, 0.22, 0.3, 0.5);
        this.tone('triangle', 196, 98, 0.7, 0.3, 0.75);
        break;
    }
  }
}
