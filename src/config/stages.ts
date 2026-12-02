/**
 * Stage definitions and difficulty scaling (design document, sections 5 and 6).
 * One cycle has five stages. Values that differ by stage are here.
 */
import { CYCLE_DIFFICULTY_FACTOR, CYCLE_DIFFICULTY_MAX } from './tuning';

export type StageKind = 'smallBirds' | 'eggs' | 'fortress';

export interface SmallBirdStage {
  kind: 'smallBirds';
  birdCount: number;
  diveSpeed: number;
  diveInterval: number;
  maxDivers: number;
}

export interface EggStage {
  kind: 'eggs';
  hatchTimeMin: number;
  hatchTimeMax: number;
  largeBirdSpeed: number;
}

export interface FortressStage {
  kind: 'fortress';
}

export type StageDef = SmallBirdStage | EggStage | FortressStage;

export const STAGES: readonly StageDef[] = [
  { kind: 'smallBirds', birdCount: 16, diveSpeed: 9, diveInterval: 1.6, maxDivers: 2 },
  { kind: 'smallBirds', birdCount: 18, diveSpeed: 11, diveInterval: 1.2, maxDivers: 3 },
  { kind: 'eggs', hatchTimeMin: 6, hatchTimeMax: 14, largeBirdSpeed: 7 },
  { kind: 'eggs', hatchTimeMin: 4, hatchTimeMax: 10, largeBirdSpeed: 9 },
  { kind: 'fortress' },
];

export const STAGES_PER_CYCLE = STAGES.length;

/** Difficulty multiplier after a number of completed cycles (0 for the first cycle). */
export function difficultyFactor(completedCycles: number): number {
  const cycles = Math.max(0, Math.floor(completedCycles));
  return Math.min(CYCLE_DIFFICULTY_MAX, Math.pow(CYCLE_DIFFICULTY_FACTOR, cycles));
}
