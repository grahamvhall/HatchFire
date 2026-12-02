# Decisions

Selections for details that the design document (docs/DESIGN.md) does not specify, and
changes from it. Newest entries are at the bottom.

## M0 Scaffold

1. **three.js version: 0.187.0 (r187).** The design document names r186 as the newest stable
   release. On the day of the scaffold, npm had r187 as the newest stable release, so r187 is the
   pinned version, with `@types/three` at the same version.

2. **Renderer: WebGPURenderer, with its own WebGL 2 fallback.** The r187 source
   (`src/renderers/webgpu/WebGPURenderer.js`) changes to `WebGLBackend` when WebGPU is not
   available. A test in headless Chromium with no WebGPU adapter showed the fallback in operation:
   the scene drew correctly with the WebGL 2 backend. WebGPU itself is not yet tested on a real
   device.

3. **Starfield uses instanced quads, not `Points`.** In r187 the WebGPU backend draws point
   primitives at a size of 1 pixel only (`PointsNodeMaterial` documentation). Stars of 1 pixel are
   almost invisible at device pixel ratio 2. Each starfield layer is one `InstancedMesh` of small
   quads, which gives the same result on the two backends. This is 3 draw calls in total. The
   particle system in M8 will need the same selection.

4. **No `LineLoop`.** The r187 renderer does not support `LineLoop`. Use `Line` with the first
   point repeated at the end, or `LineSegments`.

5. **TypeScript 6.0.3, not 7.** `typescript-eslint` 8.74 supports TypeScript versions below 6.1
   only. Move to TypeScript 7 when the lint tools support it.

6. **Pre-commit hook without an extra dependency.** The hook is the shell script
   `.githooks/pre-commit`. The `prepare` script sets `core.hooksPath` to `.githooks` on
   `npm install`. This avoids a hook manager such as husky, which is not in the approved
   dependency list.

7. **Dependency rule is a lint rule.** ESLint rejects imports of three.js, view, audio and input
   in `src/sim` and `src/config`, rejects the browser globals there, and rejects `Math.random`.

8. **Layout on screens that are not 9:16.** The canvas is a column of full height with a maximum
   width of 9/16 of the height. A wide screen shows a dark border on each side. A phone that is
   taller than 9:16 shows the full playfield width, with more starfield above and below the
   playfield. The HUD can use this space in a later milestone.

9. **Camera.** Field of view 30 degrees, tilt 4 degrees about the x axis, 3% margin around the
   playfield. The tilt makes the lower edge of the playfield approximately 2% wider on the screen
   than the upper edge.

10. **Playfield outline.** M0 draws a dim outline of the playfield limits so that the empty
    playfield is visible. It can stay or go when the HUD is made.

11. **The design document keeps the name of the reference game.** `docs/DESIGN.md` is a copy of
    the design document, and its originality rule names the game that must not be copied. That
    word is in no other file.

## M1 Player

12. **The `Actions` type is in `src/sim/actions.ts`.** The design document puts the actions in
    `src/input/actions.ts`, but the simulation reads the type and must not import from `input`.
    The type is in `sim`. `src/input/actions.ts` combines the devices into one `Actions` object.

13. **Fire interval.** Fire is automatic while the control is held, and a shot needs a free bullet
    in the pool of `PLAYER_MAX_BULLETS`. A new constant `PLAYER_FIRE_INTERVAL` (0.12 s) is the
    shortest time between two shots, so that the two bullets do not leave as one pair.

14. **Ship movement has no acceleration.** The speed is `moveAxis` multiplied by `PLAYER_SPEED`.
    The movement limit is the playfield edge less `PLAYER_RADIUS`.

15. **Events.** The simulation writes events to a queue of fixed size with event objects that are
    made once. The game loop clears the queue after the steps of each frame. `PlayerFired` is the
    only event in M1.

16. **Step order.** One step moves the bullets, then moves the ship, then fires. A new bullet
    starts at the ship position of the same step.

17. **Pause in M1.** Esc, P or Start stops the simulation and shows a "PAUSED" label. The page
    also pauses when it is hidden, and it stays paused until the player presses pause again. The
    pause menu and the state machine come in M2 and M9.

18. **Slow frames.** A frame longer than `MAX_FRAME_TIME` (100 ms) is clamped, so on a device
    that cannot hold 10 frames/s the game runs slow and does not skip.

19. **Lights.** The scene has one ambient light and one directional light. The models use
    `MeshStandardNodeMaterial` with flat shading and an emissive colour. Bullets use a basic
    material with no light.

20. **Tests for input mathematics** are in `tests/input` (the gamepad dead zone in M1, and the
    tilt functions in M7).

## M2 Stage 1

21. **Pause is not a simulation state.** The game loop stops the steps while the game is paused.
    The simulation states are Title, StageIntro, Playing, PlayerDeath, StageClear and GameOver.
    This keeps pause out of the input record of a replay. There is no Boot state: the page starts
    in Title.

22. **Start of a game.** A press of fire starts a game from Title. The Play button gives the
    simulation one step of fire. On the game over screen, fire or "Play again" starts a new game
    directly, after `GAME_OVER_LOCK_TIME`. The design document has GameOver -> Title, but its
    game over screen has a "Play again" button, so the direct start is used.

23. **Only stage 1 is made.** `IMPLEMENTED_STAGES` in `stages.ts` is 1. After a stage clear, the
    game plays stage 1 again, and the stage number on the HUD goes up. The cycle and its
    difficulty factor do not change until all five stages are made.

24. **Lives.** `lives` is the number of ships, with the ship in play included. The game starts
    with 3, a hit removes 1, and the game is over at 0. The HUD shows one mark for each ship in
    reserve.

25. **Formation.** Stage 1 has rows of 5, 6 and 5 birds (16). Each row is centred, so the rows
    are staggered. Stage 2 will have rows of 3, 4, 5 and 6 (18). The grid moves 1.6 units each way
    with a period of 7 s. The birds enter one after the other from the left and the right in
    turn, on a curve that sweeps across the centre.

26. **Dive path.** A dive is a spline through five points: the grid position, a short move up and
    away from the ship, a wide point half-way down, the position of the ship at the start of the
    dive, and a point below the bottom edge on the other side. The bird flies it at a constant
    speed. The bird does not follow the ship after the dive starts. All the distances are
    `DIVE_*` constants in `tuning.ts`.

27. **Dive selection.** When the dive timer is complete and fewer than the maximum number of
    birds are in a dive, one random bird in the grid starts a dive. The first dive is
    `DIVE_FIRST_DELAY` (2.5 s) after the stage start.

28. **Enemy fire.** Each `ENEMY_FIRE_INTERVAL` (0.9 s), if one of the 4 enemy bullets is free, one
    random bird in the grid or in a dive drops a bullet straight down. A bird lower than
    `ENEMY_FIRE_MIN_HEIGHT` (5 units) above the ship line does not fire, so that there is time to
    move.

29. **Collision between the ship and a bird.** The two are destroyed. The bird gives no points.

30. **Scores by state.** A bird in the Diving state gives 60. A bird in the Entering, InFormation
    or Returning state gives 20.

31. **Enemies during PlayerDeath and GameOver.** They continue to move, but they start no dives
    and fire no bullets. If the last bird and the ship die in the same step, the player death
    comes first and the stage clear follows when the ship appears again.

32. **High score.** The simulation keeps the high score in the world state. `main.ts` reads it
    from `localStorage` at the start and writes it at game over.

33. **Kill particles are made now, not in M8.** The first review of the game feel needs to show a
    kill and a player death. The pooled particle burst is in `view/effects/particles.ts`. Bloom,
    screen shake, hit-stop and sound stay in M8.

34. **Small birds are three instanced meshes** (bodies, left wings, right wings), so the hinged
    wings cost 3 draw calls for all birds.

35. **Replay test.** The input record is a list of actions that does not read the world. It
    moves the ship from side to side with fire held. The test compares the final score, stage,
    lives and state of three runs with the same seed.

## M3 Shield and stage 2

36. **Milestone reviews.** From M3 the owner asked for all remaining milestones in one pass, so
    there was no stop for review after each milestone and the dive paths were not approved before
    M4. The dive constants stay open for tuning.

37. **Shield press.** The shield starts on a press, not while the control is held. A held control
    does not start the shield again after the cooldown.

38. **Shield kills give points.** An enemy that touches the shield is destroyed and gives its
    normal points. An enemy bullet that touches the shield is destroyed.

39. **Shield after a death.** When the ship appears again, the shield is ready (no cooldown).

40. **Shield timers** run in all states in which the ship is in play (StageIntro, Playing and
    StageClear).

## M4 Stages 3 and 4

41. **Egg path.** An egg comes down from the top edge at `EGG_ENTER_SPEED` to a random start
    height, then moves to the side at `EGG_DRIFT_SPEED`, sways up and down on a sine path, and
    descends slowly to `EGG_FLOOR_Y`. An egg that leaves one side comes back at the other side.
    The hatch timer starts when the egg is on the playfield. The egg is in the Cracking state for
    the last `EGG_CRACK_TIME` (1.2 s).

42. **Large bird flight.** The bird moves to the side at a constant speed and turns at the
    playfield sides. Up and down, it moves on a smooth curve from its height to
    `LARGE_BIRD_SWOOP_CLEARANCE` above the ship line (Swooping), then to a random height
    (Climbing). The speed of the stage is divided between the two directions with
    `LARGE_BIRD_SIDE_FACTOR` and `LARGE_BIRD_VERTICAL_FACTOR`.

43. **Hit zones.** The body is a circle. Each wing is a rectangle to the side of the body. The
    body has priority. A wing that is shot off is not a zone until it is back, so a bullet goes
    through that space.

44. **Missing wing.** A bird with one wing moves to the side of the missing wing and stays at the
    playfield side until the wing is back. A bird with no wings keeps its direction.

45. **Large bird against the ship.** The ship is destroyed. The large bird is not. With the shield
    on, a large bird that touches the shield is destroyed and gives its body score.

46. **Enemy fire in stages 3 and 4.** Large birds use the same fire timer and the same pool of 4
    bullets as the small birds. Eggs do not fire.

47. **Cracks.** A dark zigzag appears on the egg and gets longer, the egg shakes, and its colour
    goes from cream to orange.

## M5 Stage 5

48. **Fortress layout.** The fortress position is the centre of the band. The hull (14 x 4 cells
    of 0.9 x 0.55) is below the band, and the pilot is 0.95 above it. A solid roof above the band
    stops all bullets that do not hit the pilot.

49. **Band.** The band is a ring of 24 cells with a radius of 4.5 that rotates about the vertical
    axis. Gameplay is 2D, so a cell has the position `x = radius * sin(angle)` and a width that
    goes to zero at the sides of the ring. Only the cells on the front half can be hit, and only
    these are drawn. A gap moves across the front in 2 s and comes back after one turn (4 s).

50. **Pilot.** A bullet can hit the pilot only if the hull column below it is open and the band
    has a gap at that position at that time.

51. **Fortress movement.** It comes in at `FORTRESS_ENTER_SPEED` to `FORTRESS_START_Y`, then
    descends at `FORTRESS_DESCENT_SPEED` multiplied by the difficulty factor. The band speed does
    not change with the difficulty. When the lower edge is `FORTRESS_REACH_CLEARANCE` above the
    ship line, the player loses a life and the fortress moves back up
    `FORTRESS_RETREAT_DISTANCE` (8 units). The shield and the invulnerable time do not stop this.

52. **Pilot bonus.** 4,000 at the start height and 1,000 at the ship height, linear between
    them, rounded to 10.

53. **Fortress fire.** Each `FORTRESS_FIRE_INTERVAL` (1.3 s) a bullet drops from a random point
    on the lower edge. It uses the same pool of 4 enemy bullets as the escort birds.

54. **Escort squad.** 6 small birds in one row, `FORTRESS_ESCORT_GAP` below the fortress, with
    the stage 1 dive values. The row comes down with the fortress but not lower than
    `FORTRESS_ESCORT_MIN_HEIGHT` above the ship line. One dead bird is replaced each
    `FORTRESS_ESCORT_RESPAWN` (5 s). When the pilot dies, the squad is destroyed with no points.

55. **Cycle.** After stage 5 the cycle number goes up and stage 1 starts. The HUD stage number
    continues (6, 7, ...). `startGame(world, stage, cycle)` can start at a later stage for tests
    and for the debug menu.

## M6 Touch and mobile shell

56. **Touch steering is a floating stick.** The point where the first finger goes down is the
    centre. A drag of 11% of the playfield width gives `moveAxis` = 1. The centre follows a finger
    that goes past this range. A drag is accepted on the full playfield, not only on the lower
    half, so the finger does not need to cover the ship. A mouse drag has the same effect.

57. **Touch fire and shield.** Fire is automatic while a finger is on the playfield. The shield
    starts from the on-screen button or from a second finger. The button is above the line of the
    ship on the right side.

58. **Pause menu.** Pause shows a menu with Resume and Quit. Quit goes to the title screen. Pause
    has no effect on the title and game over screens. A phone that turns to landscape pauses the
    game.

59. **Rotate overlay.** CSS shows it on a touch device in landscape with a height of 540 px or
    less. Tablets and desktops show the playfield in the centre with a border on each side.

60. **Full screen.** On a touch device, Play asks for full screen and then for a portrait
    orientation lock. Safari on iPhone has no full-screen API for pages, so there the game stays
    in the browser, or runs with no browser bars after "Add to Home Screen".

61. **Service worker.** `public/sw.js` is plain JavaScript with no build step. The page is network
    first. All other files are cache first, because the build gives them names with a content
    hash. After registration, the page sends the worker the list of files that it loaded, so the
    first visit is enough for offline play. Cache lookups ignore the `Vary` header. To force all
    clients to a new cache, change the `CACHE` name in `sw.js`.

62. **Icons.** `public/icon.svg` is original artwork written by hand. The PNG files in
    `public/icons` were rendered from it once with a headless browser. They are committed, and
    the build has no icon step.

63. **Not tested on real devices.** Touch, the pause menu, the offline reload, the manifest and
    the rotate overlay were tested in Chromium with phone emulation. An iPhone and an Android
    phone were not available. Wake lock, full screen and "Add to Home Screen" need a test on real
    devices.

## M7 Tilt and haptics

64. **Tilt and touch together.** Touch control is always on. Tilt adds to it when the player
    selects Tilt, the sensor is permitted, and the sensor gives data. So a device with no sensor,
    or a refused permission, uses touch with no error and no other fallback code.

65. **Permission flow.** A press of TILT on the title screen asks for the sensor permission in
    the same click. If the player refuses, the selection goes back to TOUCH and a short note is
    shown. iOS asks again on each visit, so when Tilt is saved from an earlier visit, the title
    screen shows the "Enable tilt control" button. The code calls
    `DeviceOrientationEvent.requestPermission` wherever that function is present, not only on
    iOS. The Chromium build used for the tests has the function too.

66. **Calibration.** The neutral roll angle is recorded at the first sensor sample, at each stage
    start, and from "Recalibrate tilt" in the pause menu.

67. **Tilt fire.** With tilt control, fire is automatic during a game. It is off on the title and
    game over screens, so that the game does not start without a press.

68. **Tilt sensitivity** is 0.5 to 2.0 in steps of 0.1. At 1.0, `TILT_FULL_ANGLE` gives full
    speed.

69. **Tilt parallax.** The offset is full (`TILT_PARALLAX_MAX`) at 30 degrees from neutral. The
    camera moves by 75% of the offset (0.3 units, 1.7% of the playfield width), and the starfield
    layers move by more, the near layers most.

70. **Haptics.** Short pulse: shield on, large bird kill, fortress cell. Long pulse: player
    death, fortress at the ship height. Fortress destroyed: three long pulses. The "Haptics"
    button in the pause menu is shown only where `navigator.vibrate` is present.

71. **Shake gesture for the shield: not made.** It is optional and off by default in the design
    document, and it is an open decision there.

72. **Settings** (control, tilt sensitivity, haptics, sound) are one JSON object in
    `localStorage` under `hatchfire.settings`. Values that are not correct are replaced with the
    defaults.

73. **Not tested on real devices.** The tilt mathematics have unit tests. The tilt path was
    tested in Chromium with synthetic `deviceorientation` events and a permission stub, and the
    refused-permission path with the real API. iOS Safari and Android Chrome on real phones were
    not available.

## M8 Audio and effects

74. **Audio.** `audio/synth.ts` makes each sound from oscillators and filtered noise with short
    envelopes. Each simulation event type has a sound. The `AudioContext` is made on the first
    press of a key or the screen. It is suspended while the game is paused or the page is hidden.

75. **Music.** A loop of 16 steps with a bass line and a lead line, written for this game. It
    plays during a game and not on the title and game over screens. The tempo is 104 beats/min
    and goes up 8% for each completed cycle, to a maximum of 150%.

76. **Bloom.** `RenderPipeline` with the `bloom` node from the three.js addons (strength 0.55,
    radius 0.5, threshold 0.35) on the full image. `PostProcessing` is deprecated in r187.

77. **Screen shake.** Player death 0.3 units for 0.5 s, large bird kill 0.14, fortress cell 0.06,
    fortress at the ship height 0.3, fortress destroyed 0.36 for 1.6 s. The maximum is 2% of the
    playfield width. The shake moves the camera and does not turn it.

78. **Hit-stop.** The simulation waits `HIT_STOP_TIME` (40 ms) when a large bird or the pilot
    dies. The view continues to draw.

79. **Quality levels.** If the frame time is more than 20 ms for 2 s, the game goes down one
    level: first bloom off and pixel ratio 1.5, then pixel ratio 1. It does not go back up. The
    address parameter `?quality=fixed` stops this, for tests.

80. **Performance is not measured on a phone.** The test machine has no GPU, so the frame rate
    target could not be checked. The scene has approximately 25 draw calls with all entity types,
    and the bloom adds its blur passes.

## M9 Polish and release

81. **Debug overlay.** F3 or a four-finger tap shows the frame time, the renderer backend, the
    quality level, the game state, the entity counts and the tilt values. Its menu starts stage
    1 to 5 of cycle 1 or cycle 2. It is in the production build too, because the device tests
    need it.

82. **Deployment.** `.github/workflows/deploy.yml` runs lint, the format check, the tests and the
    build on each push to `main` and each pull request, and publishes a push to `main` to GitHub
    Pages. The build uses relative paths, so it runs from a project path such as
    `/HatchFire/`. The host selection in the design document is open: this workflow is for
    GitHub Pages, and the same `dist` folder works on Cloudflare Pages.

83. **Release.** The `main` branch was made from the work branch after M9, and the owner set the
    Pages source to "GitHub Actions". Each push to `main` publishes to
    `https://grahamvhall.github.io/HatchFire/`.

84. **Installable.** Lighthouse removed its installable audit in version 12. In place of it,
    Chromium's own check (`Page.getInstallabilityErrors`) was run on the production build, and it
    gave no errors. Offline reload was tested with the service worker.

85. **Tuning pass.** A test bot (not in the repository) played all five stages. It cleared each
    stage type and got to cycle 2 or 3 in the good runs, so all stages can be won and the cycle
    values scale. No tuning values were changed: the values in section 6 of the design document
    are in use. One point for a playtest: the bot destroyed the fortress in approximately 15 s,
    so the pilot bonus is almost always near its maximum. A slower band, a higher start bonus
    range or a thicker hull are possible changes.

86. **First load size.** The JavaScript is 245 kB with gzip compression. The target is less than
    400 kB.

## More 3D (after M9)

87. **Depth is in the view only.** The owner asked for more 3D. Gameplay stays on the flat plane:
    collisions, movement and paths use x and y only, and no simulation file changed. All the
    changes below are in `src/view`.

88. **Movement out of the plane is small.** A small bird in a dive comes up to 0.9 units toward
    the camera in the middle of the dive. With the camera at approximately 60 units, this moves
    its place on the screen by less than 0.15 units at the playfield sides, so a bullet still
    hits where the bird appears. Birds in the grid and the ship move 0.1 units.

89. **Rotation.** Small birds tip their nose toward the camera and roll into a turn. Eggs spin
    about their long axis and nod. The crack does not spin, so it stays on the front. Large birds
    pitch with the swoop. Their roll is small (0.16 rad) so that the two wings always show: a
    hidden wing would look like a wing that was shot off.

90. **Fortress.** The hull is a curved wall (the sides are 1.3 units behind the centre, and each
    lower row is 0.14 behind the row above). The fortress leans toward the camera and turns
    slowly from side to side by 0.09 rad. A dark drum inside the band shows through a gap.

91. **Debris.** A kill throws solid shards that tumble and fly toward the camera, from one pooled
    `InstancedMesh` of 140 tetrahedra (1 draw call).

92. **Camera.** The tilt is 6.5 degrees (it was 4), so the lower edge of the playfield is
    approximately 3% wider on the screen than the upper edge. The camera moves 2.2% of the ship
    position to the side. Tilt parallax and this movement together are limited to 0.3 units
    (1.7% of the playfield width).

93. **Lights and background.** A pink light from behind and a blue fill light give the facets
    bright edges. A small ringed planet is far behind the stars in the top right corner. The egg
    and large-bird colours are darker than before, so that the bloom does not hide their facets.

94. **Ship model.** The ship now has a canopy, two swept wings that slope down, two upright tail
    fins and an engine flame that flickers. Its visible half-width (0.68) is larger than its
    collision radius (0.55), so a hit on a wing tip does not destroy it.
