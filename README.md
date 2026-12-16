# Swing Shift

Swing Shift is a 3D crane game about steady hands and heavy loads. Drive the carrier into position, deploy the pads, hook the marked load, and set it down inside the amber ring. Nine open shifts cover six crane types and five sites.

Play in your browser: <https://xz64uj777.github.io/new-crane/>

Every push to `main` builds and deploys the site with GitHub Actions (`.github/workflows/deploy.yml`).

![Shift board](docs/board.png)

## Shifts

| # | Shift | Crane | Load | Site |
|---|-------|-------|------|------|
| 1 | First Pick | Yard crane | Crate | North Yard |
| 2 | Truss Pick | Rental crane | Steel truss | Steel Yard |
| 3 | Long Haul | Yard crane | Pipe | Steel Yard |
| 4 | Top Floor | Lattice crane | Steel beam | High-Rise |
| 5 | Tower Set | Tower crane | Steel beam | High-Rise |
| 6 | Panel Set | Heavy crane | Precast panel | West Warehouse |
| 7 | Night Dock | Heavy crane | Container | Docks |
| 8 | Ridge Line | Heavy crane | Turbine blade | Wind Ridge |
| 9 | Track Pick | Crawler crane | Heavy block | North Yard |

![Ridge Line](docs/ridge-line.png)

## Run locally

You need Node.js 22 or newer.

```sh
npm install
npm run dev        # http://localhost:3000
```

Other scripts:

```sh
npm run build      # production build in dist/
npm run preview    # serve the production build
npm run typecheck  # TypeScript check
npm test           # simulation and shift tests
```

The GitHub Pages build sets `BASE_PATH=/new-crane/` so asset links match the project URL. Local commands use `/`.

## Controls

| Keys | Action |
|------|--------|
| `A` / `D` | Slew left / right |
| `W` / `S` | Boom up / down |
| `Z` / `C` | Boom out / in |
| `Q` / `R` | Hoist up |
| `E` / `F` | Hoist down |
| `Enter` | Deploy or stow pads |
| `Space` | Hook or release load |
| Drag | Look around the site |
| Scroll | Zoom the camera |

On a phone, use the left stick for slew and boom, the right pad for hoist and reach, and the two deck buttons for pads and hook.

## Project layout

- `src/game/` holds the simulation and rendering code: crane physics (`sim.ts`), the Three.js site and camera (`world.ts`), cranes, loads, scenery, audio, and the shift list (`shifts.ts`).
- `src/ui/` holds the React interface: the shift board, control deck, gauges, job ticket, result card, and help sheet.
- `src/game/shifts.test.ts` runs an autopilot through all nine shifts.
