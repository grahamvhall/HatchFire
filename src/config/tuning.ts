/**
 * All gameplay constants (design document, section 6).
 * Distances are in playfield units and times are in seconds.
 * These are start values. Playtests will change them.
 */

// Simulation clock
export const SIM_STEP = 1 / 60;
export const MAX_FRAME_TIME = 0.1;
/** Short pause of the simulation when a large bird or the pilot dies. */
export const HIT_STOP_TIME = 0.04;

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

// Game state timers
export const STAGE_INTRO_TIME = 2.0;
export const STAGE_CLEAR_TIME = 1.5;
export const PLAYER_DEATH_TIME = 1.5;
/** Time on the game over screen before a new game can start. */
export const GAME_OVER_LOCK_TIME = 1.5;

// Small birds (counts, dive speed, dive interval and divers by stage are in stages.ts)
export const SMALL_BIRD_RADIUS = 0.5;
export const MAX_SMALL_BIRDS = 18;
/** Height of the top row of the formation. */
export const FORMATION_TOP_Y = 11;
export const FORMATION_SPACING_X = 2.0;
export const FORMATION_SPACING_Y = 1.8;
/** The grid moves from side to side by this distance each way. */
export const FORMATION_SWAY_AMPLITUDE = 1.6;
/** Time for one full side-to-side movement of the grid. */
export const FORMATION_SWAY_PERIOD = 7;
/** Time for a bird to fly from the top edge to its grid position at the stage start. */
export const BIRD_ENTER_TIME = 1.4;
/** Delay between the entries of two birds. */
export const BIRD_ENTER_STAGGER = 0.12;
/** Time for a bird to fly from the top edge back to its grid position after a dive. */
export const BIRD_RETURN_TIME = 1.2;
/** Height above the top edge where birds enter and return. */
export const BIRD_TOP_MARGIN = 1.5;

// Dive path (see sim/systems/dive.ts for the shape)
/** Time after the stage start before the first dive. */
export const DIVE_FIRST_DELAY = 2.5;
/** The bird first moves this distance to the side and up, away from the ship. */
export const DIVE_PEEL_X = 2.4;
export const DIVE_PEEL_Y = 1.4;
/** The widest point of the curve, as a distance to the side of the start point. */
export const DIVE_SWING_X = 5.0;
/** Height above the ship line at which the curve passes the ship position. */
export const DIVE_PASS_HEIGHT = 0.4;
/** Distance to the side that the bird moves after it passes the ship. */
export const DIVE_EXIT_X = 3.0;

// Enemy bullets
export const ENEMY_BULLET_SPEED = 10;
export const ENEMY_MAX_BULLETS = 4;
export const ENEMY_BULLET_HALF_W = 0.1;
export const ENEMY_BULLET_HALF_H = 0.3;
/** Time between enemy shots, if a bullet is free. */
export const ENEMY_FIRE_INTERVAL = 0.9;
/** An enemy fires only when it is this distance or more above the ship line. */
export const ENEMY_FIRE_MIN_HEIGHT = 5;

// Eggs (hatch times by stage are in stages.ts)
export const EGG_COUNT = 8;
export const EGG_RADIUS = 0.5;
/** Speed at which an egg comes down from the top edge to its start height. */
export const EGG_ENTER_SPEED = 7;
/** Start heights of the eggs are between these two values. */
export const EGG_START_Y_MIN = 4;
export const EGG_START_Y_MAX = 11;
/** Slow descent after the entry, down to EGG_FLOOR_Y. */
export const EGG_DESCENT_SPEED = 0.25;
export const EGG_FLOOR_Y = -1;
/** Movement to the side. An egg that leaves one side comes back at the other side. */
export const EGG_DRIFT_SPEED = 2.2;
/** Up and down sway on the sine path. */
export const EGG_SWAY_AMPLITUDE = 0.9;
export const EGG_SWAY_PERIOD = 2.4;
/** Time in the Cracking state before the hatch. */
export const EGG_CRACK_TIME = 1.2;

// Large birds (speeds by stage are in stages.ts)
export const WING_REGROW_TIME = 3.0;
export const LARGE_BIRD_BODY_RADIUS = 0.6;
/** Each wing is a rectangle at this distance to the side of the body centre. */
export const LARGE_BIRD_WING_OFFSET_X = 1.05;
export const LARGE_BIRD_WING_HALF_W = 0.6;
export const LARGE_BIRD_WING_HALF_H = 0.28;
/** A swoop starts from a height between these two values. */
export const LARGE_BIRD_TOP_MIN = 5;
export const LARGE_BIRD_TOP_MAX = 11;
/** Height above the ship line at the bottom of a swoop. */
export const LARGE_BIRD_SWOOP_CLEARANCE = 0.4;
/** Parts of the bird speed that go to the side and up or down. */
export const LARGE_BIRD_SIDE_FACTOR = 0.6;
export const LARGE_BIRD_VERTICAL_FACTOR = 0.8;

// Fortress
export const FORTRESS_DESCENT_SPEED = 0.25;
export const FORTRESS_HULL_COLS = 14;
export const FORTRESS_HULL_ROWS = 4;
export const FORTRESS_BAND_CELLS = 24;
export const FORTRESS_BAND_SPEED = 0.25;
export const FORTRESS_ESCORT_COUNT = 6;
/** Size of one hull cell. */
export const FORTRESS_CELL_W = 0.9;
export const FORTRESS_CELL_H = 0.55;
/** Height of the fortress centre (the band) when the descent starts. */
export const FORTRESS_START_Y = 11.5;
/** Speed at which the fortress comes in from the top edge. */
export const FORTRESS_ENTER_SPEED = 4;
/** Distance from the fortress centre down to the centre of the top hull row. */
export const FORTRESS_HULL_OFFSET_Y = 0.9;
/** The band is a ring with this radius. Only the front half can be hit. */
export const FORTRESS_BAND_RADIUS = 4.5;
export const FORTRESS_BAND_HALF_H = 0.28;
/** Distance from the fortress centre up to the pilot. */
export const FORTRESS_PILOT_OFFSET_Y = 0.95;
export const FORTRESS_PILOT_RADIUS = 0.5;
/** Distance from the fortress centre up to the solid roof, which stops bullets. */
export const FORTRESS_ROOF_OFFSET_Y = 0.45;
/** The fortress reaches the ship when its lower edge is this distance above the ship line. */
export const FORTRESS_REACH_CLEARANCE = 1.0;
/** After it reaches the ship, the fortress moves back up by this distance, at this speed. */
export const FORTRESS_RETREAT_DISTANCE = 8;
export const FORTRESS_RETREAT_SPEED = 6;
/** Time between bullets from the lower edge of the fortress. */
export const FORTRESS_FIRE_INTERVAL = 1.3;
/** Time before a dead escort bird is replaced. */
export const FORTRESS_ESCORT_RESPAWN = 5;
/** Distance from the lower edge of the fortress down to the escort row. */
export const FORTRESS_ESCORT_GAP = 2.2;
/** The escort row does not go lower than this distance above the ship line. */
export const FORTRESS_ESCORT_MIN_HEIGHT = 6;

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
