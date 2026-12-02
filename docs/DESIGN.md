# Hatchfire — Game Design Document

Dec 2, 2026 · @Graham

## 1. Overview

Hatchfire is a single-player arcade shooter that runs in a web browser. It uses three.js to show a 2D playfield with 3D models and effects (2.5D). The structure follows the fixed-screen shooters of 1980: five stages that repeat, with each cycle more difficult than the last.

**Goals**

- A complete five-stage loop that plays well with keyboard, gamepad, touch and, on iOS and Android, device tilt.

- 60 frames per second on a mid-range phone and on a laptop with integrated graphics.

- One static site. No server is necessary for version 1.

- Code that is easy to tune: all gameplay numbers are in one configuration file.

- Game logic that has no dependency on three.js, so that unit tests can run it without a browser.

**Non-goals for version 1**

- Multiplayer.

- Online accounts or an online high-score table (see section 9).

- A physics engine.

- Model files, texture files or audio files from external sources.

**Originality rule**

The game uses the general mechanics of the genre only. All names, models, colours, sounds, music and text must be original work. Do not copy sprites, sound effects, music, the title, or the screen layout of Phoenix or of any other published game. Do not use the word "Phoenix" in the game, the code, the repository name or the metadata.

## 2. Tech stack and project structure

The project is a TypeScript application that Vite builds into a static site.

| Area                       | Choice                                                    | Notes                                                                                                                 |
|----------------------------|-----------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Language                   | TypeScript, strict mode                                   | No any in the sim folder                                                                                              |
| Build                      | Vite                                                      | npm run dev, npm run build, npm run preview                                                                           |
| Rendering                  | three.js, newest stable release (r186 on 2 December 2026) | Pin the exact version in package.json                                                                                 |
| Renderer                   | WebGPURenderer from three/webgpu                          | Confirm the WebGL 2 fallback in the manual for the pinned version. If the fallback is not reliable, use WebGLRenderer |
| Audio                      | Web Audio API, direct                                     | All sounds are synthesised in code                                                                                    |
| Unit tests                 | Vitest                                                    | Tests cover the sim folder                                                                                            |
| Lint and format            | ESLint and Prettier                                       | Run in a pre-commit hook                                                                                              |
| Physics, ECS, UI framework | None                                                      | HUD and menus are plain HTML and CSS above the canvas                                                                 |

**Folder layout**

hatchfire/  
index.html  
package.json  
vite.config.ts  
CLAUDE.md short rules for Claude Code (see section 9)  
docs/DESIGN.md this document  
src/  
main.ts start-up, wires sim + view + audio + input  
config/  
tuning.ts all gameplay constants (section 6)  
stages.ts stage definitions and difficulty scaling  
sim/ pure game logic, NO three.js imports  
world.ts world state and the fixed-step update  
stateMachine.ts game states (section 4)  
entities/ player, bullet, smallBird, egg, largeBird, fortress  
systems/ movement, formation, dive, collision, spawn, score  
paths.ts spline paths for dives  
rng.ts seeded random number generator  
events.ts typed events from sim to view and audio  
view/ three.js only, reads sim state, never changes it  
renderer.ts renderer, camera, resize, post-processing  
meshes/ procedural geometry for each entity type  
effects/ starfield, particles, shield, screen shake  
hud.ts HTML overlay: score, lives, shield bar  
input/  
actions.ts moveAxis, fire, shield, pause  
keyboard.ts touch.ts gamepad.ts tilt.ts  
device.ts sensor permission, haptics, wake lock, orientation  
audio/  
synth.ts synthesised effects and music loop  
tests/  
sim/ Vitest specs

**Dependency rule:** sim imports nothing from view, audio or input. view and audio read the state of sim and listen to its events.

## 3. 2.5D presentation

All gameplay occurs on one flat plane, and the 3D is for appearance only. Collisions, movement and paths use two coordinates (x, y).

**Playfield**

- Size: 18 units wide and 32 units high (ratio 9:16, portrait).

- Origin: the centre of the playfield. The x axis points right and the y axis points up.

- The gameplay plane is z = 0.

- On a wide screen, show the playfield in the centre with a dark border on each side. On a phone in portrait, the playfield fills the screen.

**Camera**

- Use a PerspectiveCamera with a narrow field of view (approximately 30 degrees) at a large distance on the z axis. This gives a small depth effect without distortion of the playfield edges.

- Tilt the camera a few degrees about the x axis so that models show their top surfaces.

- The camera can shake and can move a small distance in x with the player (parallax). It must not change the visible playfield limits by more than 2%.

**Art direction**

- Low-polygon models that the code builds from three.js geometry. There are no model files in version 1.

- Dark space background, bright emissive colours on the models, and a bloom pass.

- Each enemy type has its own colour so that the player can identify it quickly.

- A starfield with three layers of Points at different z depths, which scroll down at different speeds.

**Models**

| Entity      | Construction                                                                    | Animation                                 |
|-------------|---------------------------------------------------------------------------------|-------------------------------------------|
| Player ship | Wedge body with two fins                                                        | Banks (rotates about y) when it moves     |
| Shield      | Transparent sphere with a fresnel edge                                          | Pulse while on, flicker in the last 0.5 s |
| Small bird  | Body and two wing meshes on hinges                                              | Wings flap, body banks into a dive        |
| Egg         | Stretched icosphere                                                             | Sways, cracks appear before it hatches    |
| Large bird  | Body and two large wings, each wing a separate object                           | Wing shrinks when hit, grows back         |
| Fortress    | Hull as a grid of box cells (InstancedMesh), a ring of band cells, a pilot core | Band rotates, cells break into particles  |
| Bullets     | Short emissive capsules                                                         | None                                      |

**Effects**

- Particle bursts for each kill, from one pooled Points object.

- Screen shake for player death and for fortress hits.

- A short hit-stop (40 ms pause of the simulation) when a large bird or the pilot dies.

## 4. Architecture

The simulation and the view are separate. The simulation advances in fixed steps, and the view draws the newest simulation state on each animation frame.

**Game loop**

1.  requestAnimationFrame gives the elapsed time. Clamp it to 100 ms so that a paused tab does not cause a jump.

2.  Add the time to an accumulator. While the accumulator holds 1/60 s or more, run one world.step() and subtract 1/60 s.

3.  The view draws with interpolation between the last two simulation states.

4.  When the page is hidden (visibilitychange), pause the game and suspend the audio context.

**Game states**

Boot -\> Title -\> StageIntro -\> Playing -\> StageClear -\> StageIntro (next stage). From Playing, a hit goes to PlayerDeath, then to Playing if lives remain or to GameOver if not. GameOver goes to Title. Paused can interrupt Playing and returns to it.

**Entities**

- Entities are plain objects in fixed-size pools (bullets, enemies, particles). Do not allocate objects during Playing.

- Each entity has x, y, vx, vy, radius or half-sizes, alive, and a state field.

- Each enemy type has a small state machine (see section 5).

**Collision**

- Use circle and axis-aligned rectangle tests. With fewer than 100 objects, test all pairs that can interact. No spatial index is necessary.

- Large birds have three hit zones: body, left wing, right wing.

- The fortress tests bullets against its cell grid and band cells before the pilot.

**Events**

The simulation sends typed events (EnemyKilled, PlayerHit, ShieldOn, EggHatched, FortressCellDestroyed, StageCleared, and others). The view, the audio and the haptics listen to these events. The simulation does not call them directly.

**Determinism**

All random numbers come from the seeded generator in rng.ts. With the same seed and the same input record, the simulation gives the same result. This permits replay tests.

**Input**

Each input device converts its signals to the same four actions. The simulation reads only the actions.

| Action              | Keyboard                       | Gamepad           | Touch                                      | Tilt (iOS and Android)              |
|---------------------|--------------------------------|-------------------|--------------------------------------------|-------------------------------------|
| moveAxis (-1 to +1) | Left and right arrows, A and D | Left stick, D-pad | Drag in the lower half of the screen       | Device roll angle                   |
| fire (hold)         | Space                          | Button A          | Automatic while a finger is on the screen  | Automatic, or tap on the right side |
| shield (press)      | Shift or Down arrow            | Button B          | Shield button, or tap with a second finger | Shield button                       |
| pause               | Esc or P                       | Start             | Pause button                               | Pause button                        |

**Mobile device features (input/tilt.ts and input/device.ts)**

- **Tilt steering:** Read the roll angle from deviceorientation (gamma in portrait). Subtract a neutral angle that the game records when the stage starts, apply a dead zone, then scale to moveAxis. Apply a low-pass filter to remove jitter. Give the player a "Recalibrate" button in the pause menu.

- **Permission on iOS:** Safari gives sensor data only after DeviceOrientationEvent.requestPermission() returns granted, and the call must come from a user gesture. Show a "Enable tilt control" button on the title screen. If the player refuses, use touch control. Android Chrome usually needs no prompt. The page must be on HTTPS.

- **Control selection:** The settings menu lets the player select Touch or Tilt, and set the tilt sensitivity. Save the selection in localStorage. The default on a phone is Touch, because tilt needs a permission step.

- **Shake gesture (optional):** A sharp shake from devicemotion can operate the shield. This is off by default, because it can operate by accident.

- **Tilt parallax:** When tilt data is available, move the camera and the starfield layers a small distance with the pitch and roll angles. This is a view effect only and has no effect on gameplay.

- **Haptics:** Use navigator.vibrate() for player death, shield on, large-bird kill and fortress hits. Android Chrome supports this call. Safari on iOS did not support it at the time of writing, so detect the feature and continue without it. Confirm current support before you rely on it.

- **Wake lock:** Request a screen wake lock (navigator.wakeLock) during Playing, because tilt play gives no touch events and the screen can go dark. Release it in all other states.

- **Orientation:** The game is portrait only. Try screen.orientation.lock('portrait') in full-screen mode. If the lock is not available, show a "Rotate your device" overlay in landscape.

- **Install:** Add a web app manifest and a service worker so that the player can add the game to the home screen and play in full screen without the browser bars.

**Audio**

Create the AudioContext on the first user gesture (the same tap can also request the sensor permission). All effects are short synthesised sounds (oscillators and noise with envelopes). The music is a simple original loop with a tempo that increases with the stage cycle.

## 5. Gameplay specification

One cycle has five stages, and after stage 5 the cycle starts again with more difficult values. All numbers in this section are in the tuning table (section 6).

**Player**

- The ship moves left and right only, along a line near the bottom of the playfield. It cannot leave the playfield.

- The ship fires up. A limited number of player bullets can be on the screen at one time, so accurate shots give a faster fire rate.

- One hit from an enemy, an enemy bullet or a fortress cell destroys the ship if the shield is off.

- After a death, the ship appears again in the centre with a short period of invulnerability. Enemy bullets on the screen are removed.

- The game starts with 3 lives. An extra life is given at a score threshold, then at each multiple of a second threshold.

**Shield**

- The shield press starts a force field that stays on for a short fixed time.

- While the shield is on, the ship cannot move and cannot fire. Enemies and bullets that touch the shield are destroyed.

- When the shield goes off, a cooldown starts. The player cannot use the shield again until the cooldown is complete.

- The HUD shows the shield state: ready, on, or the cooldown progress.

**Stages 1 and 2: small birds**

- A formation of small birds enters from the top and takes positions in a grid. The grid moves slowly from side to side.

- At intervals, one or more birds leave the grid and dive at the ship along a curved path. A bird that passes the bottom edge returns to the top and goes back to its grid position.

- Birds in the grid and birds in a dive drop bullets.

- Stage 2 uses the same rules with a different formation shape, faster dives and more birds in a dive at the same time.

- The stage is clear when all birds are dead.

Small bird states: Entering -\> InFormation -\> Diving -\> Returning -\> InFormation.

**Stages 3 and 4: eggs and large birds**

- Eggs enter and move across the playfield in a sway pattern (a sine path with slow descent and wrap at the sides).

- One bullet destroys an egg.

- After a hatch time, an egg becomes a large bird. The hatch time is different for each egg.

- A large bird flies in wide swoops that reach down to the ship height, and it drops bullets.

- Only a body hit kills a large bird. A wing hit removes that wing for a few seconds, gives a small score, and makes the bird turn to the side of the missing wing. The wing then grows back.

- Stage 4 uses faster hatch times and faster swoops.

- The stage is clear when all eggs and large birds are dead.

Egg states: Swaying -\> Cracking -\> Hatched (the egg is replaced by a large bird). Large bird states: Swooping \<-\> Climbing, with wing flags leftWingGone and rightWingGone on timers.

**Stage 5: the fortress**

- A large fortress enters at the top and moves down slowly. If it comes to the ship height, the player loses a life and the fortress moves back up a fixed distance.

- The fortress has three layers of protection:

  1.  **Hull:** a grid of cells on the lower side. One bullet destroys one cell.

  2.  **Band:** a ring of cells that rotates around the middle of the fortress. A gap that the player makes in the band moves with the rotation, so the player must time the shots.

  3.  **Pilot:** the core at the centre. One hit on the pilot destroys the fortress.

- A squad of small birds attacks during this stage with the stage 1 rules. Birds that die are replaced after a delay until the fortress is dead.

- The fortress drops bullets from its lower edge.

- When the pilot dies, the fortress breaks apart (large particle effect, long screen shake, strong haptic pulse), a bonus is given, and the next cycle starts at stage 1.

**Scoring**

- Each enemy type has a base score. A bird in a dive or a swoop gives more than a bird in formation.

- The pilot bonus is larger when the fortress is higher on the screen at the time of the kill.

- The high score is kept in localStorage.

**Difficulty by cycle**

For each completed cycle, multiply enemy speed, dive frequency and enemy fire rate by a factor, up to a maximum. Decrease the egg hatch time by the same factor. The shield values do not change.

**HUD and screens**

- HUD: score, high score, lives, stage number, shield state.

- Title screen: game name, "Play", control selection (Touch or Tilt on a phone), "Enable tilt control" button where the platform needs it, sound on or off.

- Pause menu: resume, recalibrate tilt, tilt sensitivity, haptics on or off, quit.

- Game over screen: final score, high score, "Play again".

## 6. Tuning values

These are start values for config/tuning.ts, and playtests will change them. Distances are in playfield units and times are in seconds.

| Constant                           | Start value                              | Notes                                                 |
|------------------------------------|------------------------------------------|-------------------------------------------------------|
| PLAYFIELD_W, PLAYFIELD_H           | 18, 32                                   |                                                       |
| PLAYER_Y                           | -13.5                                    | Height of the ship line                               |
| PLAYER_SPEED                       | 11 units/s                               | At moveAxis = 1                                       |
| PLAYER_RADIUS                      | 0.55                                     |                                                       |
| PLAYER_BULLET_SPEED                | 30 units/s                               |                                                       |
| PLAYER_MAX_BULLETS                 | 2                                        | On screen at one time                                 |
| START_LIVES                        | 3                                        |                                                       |
| EXTRA_LIFE_FIRST, EXTRA_LIFE_EVERY | 5,000, 25,000                            | Score thresholds                                      |
| RESPAWN_INVULNERABLE               | 2.0 s                                    |                                                       |
| SHIELD_DURATION                    | 2.5 s                                    |                                                       |
| SHIELD_COOLDOWN                    | 5.0 s                                    | Starts when the shield goes off                       |
| SHIELD_RADIUS                      | 1.4                                      |                                                       |
| SMALL_BIRD_COUNT                   | 16 (stage 1), 18 (stage 2)               |                                                       |
| SMALL_BIRD_DIVE_SPEED              | 9 units/s (stage 1), 11 (stage 2)        |                                                       |
| SMALL_BIRD_DIVE_INTERVAL           | 1.6 s (stage 1), 1.2 s (stage 2)         | Time between dive starts                              |
| SMALL_BIRD_MAX_DIVERS              | 2 (stage 1), 3 (stage 2)                 |                                                       |
| ENEMY_BULLET_SPEED                 | 10 units/s                               |                                                       |
| ENEMY_MAX_BULLETS                  | 4                                        | On screen at one time                                 |
| EGG_COUNT                          | 8                                        |                                                       |
| EGG_HATCH_TIME                     | 6 to 14 s (stage 3), 4 to 10 s (stage 4) | Random for each egg                                   |
| LARGE_BIRD_SPEED                   | 7 units/s (stage 3), 9 (stage 4)         |                                                       |
| WING_REGROW_TIME                   | 3.0 s                                    |                                                       |
| FORTRESS_DESCENT_SPEED             | 0.25 units/s                             |                                                       |
| FORTRESS_HULL_GRID                 | 14 columns x 4 rows                      |                                                       |
| FORTRESS_BAND_CELLS                | 24                                       |                                                       |
| FORTRESS_BAND_SPEED                | 0.25 turns/s                             |                                                       |
| FORTRESS_ESCORT_COUNT              | 6                                        | Small birds in stage 5                                |
| CYCLE_DIFFICULTY_FACTOR            | 1.12                                     | Applied for each completed cycle                      |
| CYCLE_DIFFICULTY_MAX               | 1.8                                      | Upper limit of the factor                             |
| TILT_DEAD_ZONE                     | 2 degrees                                |                                                       |
| TILT_FULL_ANGLE                    | 18 degrees                               | Roll angle that gives moveAxis = 1 at sensitivity 1.0 |
| TILT_SMOOTHING                     | 0.25                                     | Low-pass factor for each sensor sample                |
| TILT_PARALLAX_MAX                  | 0.4 units                                | Maximum camera offset from tilt                       |
| HAPTIC_SHORT, HAPTIC_LONG          | 20 ms, 120 ms                            | Kill and shield; death and fortress                   |

**Scores**

| Event                           | Points                             |
|---------------------------------|------------------------------------|
| Small bird in formation         | 20                                 |
| Small bird in a dive            | 60                                 |
| Egg                             | 50                                 |
| Large bird wing                 | 20                                 |
| Large bird body                 | 150                                |
| Large bird body during a swoop  | 300                                |
| Fortress hull cell or band cell | 10                                 |
| Pilot                           | 1,000 to 4,000, by fortress height |

## 7. Build milestones

Build the game in ten steps, and stop after each step for a review. Each step must leave the game in a state that runs.

| Step                      | Scope                                                                                                                       | Acceptance criteria                                                                                                                                                                |
|---------------------------|-----------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| M0 Scaffold               | Vite, TypeScript, three.js, ESLint, Prettier, Vitest, folder layout, CLAUDE.md                                              | npm run dev shows the empty playfield with the starfield. npm test and npm run build complete with no errors                                                                       |
| M1 Player                 | Fixed-step loop, input actions for keyboard and gamepad, ship movement, bullets, bullet limit                               | The ship moves and fires. Unit tests cover movement limits and the bullet limit                                                                                                    |
| M2 Stage 1                | Small birds, formation, dives, enemy bullets, collisions, lives, score, HUD, game states                                    | A full stage 1 can be won and lost. A replay test with a fixed seed gives the same final score each time                                                                           |
| M3 Shield and stage 2     | Shield with duration and cooldown, stage 2 values, stage transitions                                                        | The shield blocks hits, stops movement and shows its state on the HUD. Stage 2 starts after stage 1                                                                                |
| M4 Stages 3 and 4         | Eggs, hatch, large birds, wing hit zones and regrowth                                                                       | A wing hit does not kill. A wing grows back after WING_REGROW_TIME. Unit tests cover the three hit zones                                                                           |
| M5 Stage 5                | Fortress hull, band, pilot, descent, escort birds, cycle restart with difficulty factor                                     | The pilot can be hit only through a gap. The second cycle starts with scaled values                                                                                                |
| M6 Touch and mobile shell | Touch controls, portrait layout, rotate overlay, web app manifest, service worker, wake lock, pause when the page is hidden | The game is playable from start to game over on one iPhone and one Android phone in the browser and from the home screen                                                           |
| M7 Tilt and haptics       | tilt.ts, iOS permission flow, calibration, sensitivity setting, tilt parallax, haptics with feature detection               | Tilt steering works on iOS Safari and Android Chrome. A refused permission falls back to touch with no error. Haptics operate on Android and are skipped where there is no support |
| M8 Audio and effects      | Synthesised effects, music loop, particles, bloom, screen shake, hit-stop                                                   | Each event in section 4 has a sound. The frame rate target in section 8 is met with all effects on                                                                                 |
| M9 Polish and release     | Title, pause and game over screens, settings storage, high score, tuning pass, deployment                                   | A production build is live on the static host. Lighthouse reports the app as installable                                                                                           |

**Order rule:** M2 is the first review of the game feel. Do not start M4 until the dive paths in M2 are approved.

## 8. Testing, performance and deployment

**Testing**

- Unit tests (Vitest) cover the sim folder: movement limits, collisions, hit zones, shield timers, hatch timers, fortress cell logic, score rules and extra lives.

- Replay tests run a recorded input list with a fixed seed and compare the final score and the final stage.

- Tilt mathematics (dead zone, scale, filter, calibration) are pure functions with unit tests. Sensor events themselves need tests on real devices.

- Manual device tests for each release: one iPhone with Safari, one Android phone with Chrome, one desktop browser with keyboard and gamepad.

- A debug overlay (key F3, or a four-finger tap) shows the frame time, the entity counts and the raw and filtered tilt values. A debug menu can start any stage.

**Performance targets**

| Measure                            | Target                                               |
|------------------------------------|------------------------------------------------------|
| Frame rate                         | 60 frames/s on a mid-range phone that is 3 years old |
| Draw calls                         | Fewer than 60 for each frame                         |
| Memory allocation during Playing   | None in the simulation step                          |
| Device pixel ratio                 | Limit to 2                                           |
| First load (compressed JavaScript) | Less than 400 kB                                     |

- Use InstancedMesh for small birds, fortress cells and bullets.

- If the frame time is more than 20 ms for 2 seconds, decrease the pixel ratio and switch the bloom pass off.

**Deployment**

- The build output is a static folder (dist). Host it on a static service with HTTPS, for example Cloudflare Pages or GitHub Pages. HTTPS is mandatory for the motion sensors, the wake lock and the service worker.

- A push to the main branch runs lint, tests and the build, then publishes.

- The service worker caches the application files so that the game also runs offline.

## 9. Open decisions and instructions for Claude Code

**Open decisions**

- [ ] Name: "Hatchfire" is the working name. A web search found no conflict, but the UK IPO, EUIPO and USPTO registers and the domain names are not checked.

- [ ] Web app only, or also a store release? A wrapper such as Capacitor gives App Store and Play Store builds and reliable haptics on iOS. This document assumes a web app only.

- [ ] Online high-score table. This needs a small back end and a method to reject false scores. It is not in version 1.

- [ ] Is the shake gesture for the shield wanted, or is the button sufficient?

- [ ] Host: Cloudflare Pages or GitHub Pages.

- [ ] Landscape layout for desktop and tablets: border on each side (assumed), or a wider playfield?

**Instructions for Claude Code**

1.  Save this document as docs/DESIGN.md. Write a short CLAUDE.md that points to it and repeats the dependency rule, the originality rule and the commands.

2.  Work through the milestones in section 7 in order. Do one milestone, run lint, tests and the build, then stop and give a summary. Do not start the next milestone without approval.

3.  Keep src/sim free of three.js, DOM and browser API imports. Put all gameplay numbers in config/tuning.ts. Do not put numbers directly in the systems.

4.  Before you use a three.js API, check it against the documentation for the version that is pinned in package.json. The renderer and post-processing APIs changed between releases. If WebGPURenderer causes a problem that you cannot solve quickly, change to WebGLRenderer and record the reason in docs/DECISIONS.md.

5.  Before you use a device API (DeviceOrientationEvent, navigator.vibrate, navigator.wakeLock, screen.orientation.lock), check current support for iOS Safari and Android Chrome. Always detect the feature at run time and give a fallback.

6.  Create all models, effects, sounds and music in code. Do not download assets. Obey the originality rule in section 1.

7.  Do not add dependencies other than those in section 2 without approval.

8.  Write unit tests in the same milestone as the logic that they test.

9.  When a detail is not specified here, select the simplest option, and record the selection in docs/DECISIONS.md.
