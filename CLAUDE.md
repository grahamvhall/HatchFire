# Hatchfire

An original arcade shooter for the browser: TypeScript, Vite, three.js. The full specification is
in [docs/DESIGN.md](docs/DESIGN.md). Selections that the specification does not cover are in
[docs/DECISIONS.md](docs/DECISIONS.md).

## Commands

- `npm run dev` - development server
- `npm run build` - type check and production build to `dist/`
- `npm run preview` - serve the production build
- `npm test` - unit tests (Vitest, `tests/sim` and `tests/input`)
- `npm run lint` - ESLint
- `npm run format` - Prettier (write); `npm run format:check` to check only
- `npm run check` - lint, format check, tests and build. Run this before each commit.

## Rules

- **Dependency rule.** `src/sim` and `src/config` import nothing from `src/view`, `src/audio` or
  `src/input`, and use no three.js, DOM or browser API. The view and the audio read the simulation
  state and listen to its events. They never change the state. ESLint enforces this rule.
- **Tuning.** All gameplay numbers are in `src/config/tuning.ts` and `src/config/stages.ts`. Do not
  put numbers directly in the systems.
- **Determinism.** All random numbers in the simulation come from `src/sim/rng.ts`. Do not use
  `Math.random` there. Do not allocate objects in the simulation step during play.
- **Originality rule.** Use the general mechanics of the genre only. All names, models, colours,
  sounds, music and text are original work, made in code. Do not download assets. Do not copy the
  sprites, sounds, music, title or screen layout of any published game, and do not use the name of
  the 1980 reference game in the game, the code or the metadata.
- **Dependencies.** Do not add dependencies other than those in section 2 of the design document
  without approval.
- **three.js.** The version is pinned (r187). Check each API against the source or documentation
  of that version before use. Import from `three/webgpu`.
- **Device APIs.** Detect each feature at run time and give a fallback.
- **Milestones.** Work through section 7 of the design document in order. Do one milestone, run
  `npm run check`, then stop for a review. Write unit tests in the same milestone as the logic.
- When a detail is not specified, select the simplest option and record it in
  `docs/DECISIONS.md`.

## Status

- M0 Scaffold: complete.
- M1 Player: complete.
- M2 Stage 1: complete.
- M3 Shield and stage 2: complete.
- M4 Stages 3 and 4: complete.
- M5 Stage 5: complete.
- M6 Touch and mobile shell: complete in emulation. Not tested on real devices.
- M7 Tilt and haptics: complete in emulation. Not tested on real devices.
- M8 Audio and effects: complete. Frame rate not measured on a phone.
- Next: M9 Polish and release.
