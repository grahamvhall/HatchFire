/**
 * All gameplay constants (design document, section 6).
 * Distances are in playfield units and times are in seconds.
 * These are start values. Playtests will change them.
 */

// Simulation clock
export const SIM_STEP = 1 / 60;
export const MAX_FRAME_TIME = 0.1;

// Playfield
export const PLAYFIELD_W = 18;
export const PLAYFIELD_H = 32;

// Player
export const PLAYER_Y = -13.5;
export const PLAYER_SPEED = 11;
export const PLAYER_RADIUS = 0.55;
export const PLAYER_BULLET_SPEED = 30;
export const PLAYER_MAX_BULLETS = 2;
/** Shortest time between two shots while fire is held. */
export const PLAYER_FIRE_INTERVAL = 0.12;
/** Distance from the ship centre to the point where a bullet starts. */
export const PLAYER_BULLET_SPAWN_OFFSET = 0.9;
export const PLAYER_BULLET_HALF_W = 0.08;
export const PLAYER_BULLET_HALF_H = 0.35;
export const START_LIVES = 3;
export const EXTRA_LIFE_FIRST = 5000;
export const EXTRA_LIFE_EVERY = 25000;
export const RESPAWN_INVULNERABLE = 2.0;

// Shield
export const SHIELD_DURATION = 2.5;
export const SHIELD_COOLDOWN = 5.0;
export const SHIELD_RADIUS = 1.4;

// Enemy bullets
export const ENEMY_BULLET_SPEED = 10;
export const ENEMY_MAX_BULLETS = 4;

// Eggs and large birds (values by stage are in stages.ts)
export const EGG_COUNT = 8;
export const WING_REGROW_TIME = 3.0;

// Fortress
export const FORTRESS_DESCENT_SPEED = 0.25;
export const FORTRESS_HULL_COLS = 14;
export const FORTRESS_HULL_ROWS = 4;
export const FORTRESS_BAND_CELLS = 24;
export const FORTRESS_BAND_SPEED = 0.25;
export const FORTRESS_ESCORT_COUNT = 6;

// Difficulty by cycle
export const CYCLE_DIFFICULTY_FACTOR = 1.12;
export const CYCLE_DIFFICULTY_MAX = 1.8;

// Tilt control
export const TILT_DEAD_ZONE = 2;
export const TILT_FULL_ANGLE = 18;
export const TILT_SMOOTHING = 0.25;
export const TILT_PARALLAX_MAX = 0.4;

// Haptics (milliseconds)
export const HAPTIC_SHORT = 20;
export const HAPTIC_LONG = 120;

// Scores
export const SCORE_SMALL_BIRD_FORMATION = 20;
export const SCORE_SMALL_BIRD_DIVE = 60;
export const SCORE_EGG = 50;
export const SCORE_LARGE_BIRD_WING = 20;
export const SCORE_LARGE_BIRD_BODY = 150;
export const SCORE_LARGE_BIRD_SWOOP = 300;
export const SCORE_FORTRESS_CELL = 10;
export const SCORE_PILOT_MIN = 1000;
export const SCORE_PILOT_MAX = 4000;
