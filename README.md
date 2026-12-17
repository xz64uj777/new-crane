# Swing Shift

Swing Shift is a 3D crane game about steady hands and heavy loads. Drive the carrier into position, deploy the pads, hook the marked load, and set it on its target. Shift 1 is the amber ring warm-up. The other eight are real jobs: set solar panels on racks, lay pipes on supports, lift an AC unit to the roof, stack a container, load a trailer, set a wind blade in its cradle, and load the lowboy. Nine open shifts cover six crane types and five sites.

Play in your browser: <https://xz64uj777.github.io/new-crane/>

Every push to `main` builds and deploys the site with GitHub Actions (`.github/workflows/deploy.yml`).

![Shift board](docs/board.png)

## Shifts

| # | Shift | Crane | Load | Site |
|---|-------|-------|------|------|
| 1 | First Pick | Rental crane | Crate (ring warm-up) | North Yard |
| 2 | Solar Farm | Yard crane | 3 solar panels on racks | South Field |
| 3 | Pipe Rack | Yard crane | 2 pipes on saddle racks | Steel Yard |
| 4 | Rooftop AC | Lattice crane | Rooftop unit on the roof | High-Rise |
| 5 | Tower Beam | Tower crane | Steel beam on roof seats | High-Rise |
| 6 | Container Stack | Heavy crane | Container stacked on a container | Docks |
| 7 | Night Trailer | Heavy crane | Container loaded on a flatbed | Docks |
| 8 | Ridge Blade | Heavy crane | Turbine blade in its cradle | Wind Ridge |
| 9 | Track Pick | Crawler crane | Heavy block loaded on the lowboy | North Yard |

![Ridge Blade](docs/ridge-line.png)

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
