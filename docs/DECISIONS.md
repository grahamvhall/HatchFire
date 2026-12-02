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
