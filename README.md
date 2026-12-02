# Hatchfire

An original arcade shooter for the browser, made for phones and good on a desktop. Five stages
repeat, and each cycle is more difficult than the last: two formations of small birds, two stages
of eggs that hatch into large birds, and a fortress.

All models, effects, sounds and music are made in code. There are no asset files.

## Play

| Action | Keyboard                | Gamepad           | Touch                             | Tilt           |
| ------ | ----------------------- | ----------------- | --------------------------------- | -------------- |
| Move   | Arrow keys, or A and D  | Left stick, D-pad | Drag on the playfield             | Roll the phone |
| Fire   | Space (hold)            | A                 | Automatic while a finger is down  | Automatic      |
| Shield | Shift or the down arrow | B                 | Shield button, or a second finger | Shield button  |
| Pause  | Esc or P                | Start             | Pause button                      | Pause button   |

The shield stays on for 2.5 s. While it is on, the ship cannot move or fire. It needs 5 s before
you can use it again.

On a phone, select Touch or Tilt on the title screen. Tilt needs a sensor permission. If you
refuse it, the game uses touch.

## Develop

Node.js 22 or later.

```bash
npm install
npm run dev
```

| Command           | Result                                     |
| ----------------- | ------------------------------------------ |
| `npm run dev`     | Development server                         |
| `npm run build`   | Type check and production build in `dist/` |
| `npm run preview` | Serve the production build                 |
| `npm test`        | Unit tests and the replay test             |
| `npm run check`   | Lint, format check, tests and build        |

Press F3 (or tap with four fingers) for the debug overlay. It shows the frame time and the entity
counts, and its menu can start any stage.

- All gameplay numbers are in `src/config/tuning.ts` and `src/config/stages.ts`.
- `src/sim` is the game logic. It has no three.js and no browser API, so the tests run it with no
  browser.
- The specification is `docs/DESIGN.md`. Selections that it does not cover are in
  `docs/DECISIONS.md`.

## Deploy

The build is a static folder. `.github/workflows/deploy.yml` runs the checks on each push and
publishes a push to `main` to GitHub Pages. One time, in the repository settings under Pages, set
the source to "GitHub Actions". The site must be on HTTPS for the tilt sensor, the wake lock and
the service worker. GitHub Pages gives HTTPS.

After you change a file in `public/` that has no content hash in its name (the icons or the
manifest), change the `CACHE` name in `public/sw.js`, so that installed copies get the new file.
