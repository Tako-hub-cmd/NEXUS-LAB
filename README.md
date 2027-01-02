# NEXUS LAB

**See beyond the game.** A browser-based platform that recreates the interface of a cheat client inside its own
3D simulation. It shows how ESP, radar and aim assistance work and teaches how reviewers judge suspicious play.

Every function works only inside the built-in world. NEXUS LAB never connects to, reads from or changes other
games, processes or anti-cheat systems. There is no backend; settings stay in the browser.

## Start

Needs Node.js 22 or newer and a browser with WebGL 2.

```sh
npm install
npm run dev        # development, http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the production build
```

`dist/` is static and can be put on any web server.

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| W A S D | Move | Insert | Menu |
| Shift / Space / C | Sprint / jump / crouch | F2 / F3 | Radar / ESP |
| Left / right mouse | Fire / aim | V | Third person |
| R | Reload | M | Internal / external mode |
| Esc | Pause | | All keys except Esc can be changed in Settings |

## Sections

- **Dashboard**: main controls, live view, real system status and activity log
- **Live Simulation**: playable map with bots; overlay menu (internal) or separate windows (external)
- **Visuals, Radar**: all ESP and radar options next to the live world
- **Aim Lab**: measured manual and assisted aim, trigger delay, recoil
- **Players**: live table, details, bot management
- **Config Manager**: presets, import and export with validation, comparison with the current settings
- **Detection Lab**: five scenarios with an evidence timeline, and a quiz
- **Settings**: interface, simulation, keys, performance, data

## Internal menu as a separate package

The internal menu with its simulation can be packed without the rest of the platform:

```
npm run build:internal       # dist-internal/NEXUS-Internal.html, one file, opens without a server
python3 standalone/pack.py   # dist-internal/NEXUS-Internal.zip with Windows starter and sources
node tests/e2e/internal.cjs  # opens the file from disk and uses every page
```

`Start-Windows.cmd` opens it in an Edge or Chrome window and requests Direct3D 11 (`--use-angle=d3d11`).
Hooks, packets, server checks and the capture feed all belong to the built-in simulation.

## Structure

```text
src/
  core/       settings schema, validation, configuration files, storage
  store/      application state (Zustand)
  sim/        simulation without any UI: movement, weapon, bots, navigation, maps, scenarios
  render/     Three.js: map, characters, sky, effects, weapon
  overlay/    ESP and radar drawing, world-to-screen projection
  engine/     frame loop, input, worlds, audio; connects sim, render and overlay
  ui/         controls, panels, windows, viewport
  features/   parts shared by several sections, feature catalogue, detection content
  sections/   one file per page
  app/        frame of the application
tests/unit    simulation, configuration, scenarios (Vitest)
tests/e2e     browser checks (Playwright)
tools/imgui   optional Dear ImGui studies and C++ export
```

## Design decisions

- **One world, many views.** The 3D picture, ESP, radar, player table and aim display read the same `SimWorld`
  object. ESP is drawn in the same frame and with the same camera as the 3D picture, so they cannot drift apart.
- **One canvas.** A single WebGL context moves between pages. Changing page or mode never restarts the simulation.
- **The simulation knows nothing about React.** React receives a snapshot about five times a second; canvases are
  drawn every frame. This keeps the interface cheap and makes the simulation testable in Node.
- **One settings schema.** Types, defaults, limits, import validation and controls come from the same definition.
  `features/catalog.ts` describes each feature option once for pages, menu, external panel and search.
- **Scenarios are functions of time.** Any moment of a clip can be calculated directly, so scrubbing is exact and
  the evidence timeline is measured from the clip, not drawn by hand.
- **Visibility uses real rays** from the camera to several body points, blocked by the same boxes that stop bullets.

## Tests

```sh
npm run typecheck
npm test
npm run test:e2e             # all groups; needs Playwright with Chromium
npm run test:e2e -- play     # one group: play menu sync players configs settings aim detection layout
```
