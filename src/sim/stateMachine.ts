/**
 * Game states (design document, section 4).
 *
 * Title -> StageIntro -> Playing -> StageClear -> StageIntro (next stage).
 * From Playing, a hit goes to PlayerDeath, then to Playing if lives remain or
 * to GameOver if not. Pause is not a simulation state: the game loop stops
 * the steps (see docs/DECISIONS.md).
 */
export const enum GameState {
  Title,
  StageIntro,
  Playing,
  PlayerDeath,
  StageClear,
  GameOver,
}
