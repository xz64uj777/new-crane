import { levelOf } from "./career.ts";
import {
  LOWBOY_BED,
  type CraneId,
  type JobId,
  type LoadKind,
  type Mode,
  type Pace,
  type StageSpec,
} from "./sim.ts";
import type { CamView } from "./world.ts";
import { CRANES } from "./cranes.ts";
import { loadSpec, type LoadSpec } from "./loads.ts";

export type ShiftDef = {
  id: string;
  no: number;
  title: string;
  client: string;
  siteLabel: string;
  job: JobId;
  crane: CraneId;
  mode: Mode;
  pace: Pace;
  night: boolean;
  camera: CamView;
  rank: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** Shift layout: start point and the pieces to move. */
  stage: StageSpec;
  brief: string;
};

const SOLAR_PICK = { x: 0, z: -10 };
const SOLAR_RACK = { y: 0.85 };

/**
 * Shift 1 is the short warm-up with the amber ring. Shifts 2 to 9 are real
 * jobs: set solar panels on racks, lay pipes on supports, lift an AC unit to
 * the roof, stack a container, load a trailer, set a wind blade in its cradle,
 * and load the heavy block on the lowboy.
 */
export const SHIFTS: ShiftDef[] = [
  {
    id: "first-pick",
    no: 1,
    title: "First Pick",
    client: "Harbor Freight Co.",
    siteLabel: "North Yard",
    job: "yard",
    crane: "rental",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Warm-up",
    difficulty: 1,
    stage: {
      x: 0,
      z: 0,
      heading: 0,
      theme: "yard",
      tasks: [
        {
          kind: "crate",
          from: { x: -4, z: -6 },
          to: { x: 7, z: -3, y: 0 },
          tol: 2.4,
          target: "ring",
        },
      ],
    },
    brief:
      "Warm-up. Deploy the pads, hook the crate, and set it inside the amber ring. Take your time. A steady hook beats a fast one.",
  },
  {
    id: "solar-farm",
    no: 2,
    title: "Solar Farm",
    client: "Sunfield Power",
    siteLabel: "South Field",
    job: "solar",
    crane: "yard",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Solar setup",
    difficulty: 2,
    stage: {
      x: 0,
      z: 26,
      heading: Math.PI,
      theme: "solarField",
      tasks: [0, 1, 2].map((i) => ({
        kind: "solar" as const,
        from: SOLAR_PICK,
        to: { x: 24, z: -6 - i * 6, y: SOLAR_RACK.y },
        tol: 0.7,
        target: "solar" as const,
      })),
    },
    brief:
      "Build the solar farm. Three panels wait on the south delivery pallet. Drive to the pallet, hook one panel, and carry it to an empty rack in the south yard. Set all three panels on their racks.",
  },
  {
    id: "pipe-rack",
    no: 3,
    title: "Pipe Rack",
    client: "City Pipeworks",
    siteLabel: "Steel Yard",
    job: "pipe",
    crane: "yard",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Pipe rack",
    difficulty: 2,
    stage: {
      x: -38,
      z: 28,
      heading: Math.atan2(28, -48),
      theme: "steel",
      tasks: [
        {
          kind: "pipe",
          from: { x: -10, z: -20 },
          to: { x: -30, z: -4, y: 0.7 },
          tol: 0.8,
          target: "pipeRack",
        },
        {
          kind: "pipe",
          from: { x: -10, z: -20 },
          to: { x: -30, z: 4, y: 0.7 },
          tol: 0.8,
          target: "pipeRack",
        },
      ],
    },
    brief:
      "Lay the new pipe run. Two pipe sections wait on the west pad. Hook one pipe, carry it to a concrete saddle rack, and lower it into the saddle. Set both pipes on their racks.",
  },
  {
    id: "rooftop-ac",
    no: 4,
    title: "Rooftop AC",
    client: "Meridian Build",
    siteLabel: "High-Rise",
    job: "hvac",
    crane: "lattice",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "To the roof",
    difficulty: 3,
    stage: {
      x: -30,
      z: 38,
      heading: Math.atan2(30, -18),
      theme: "tower",
      tasks: [
        {
          kind: "hvac",
          from: { x: 0, z: 20 },
          to: { x: 36, z: -32, y: 13.11 },
          tol: 0.9,
          target: "roofCurb",
        },
      ],
    },
    brief:
      "The new AC unit waits on the loading pad. Drive to it, hook it, and lift it up to the roof of the high-rise. Set it on the roof curb. Do not clip the roof edge on the way down.",
  },
  {
    id: "tower-beam",
    no: 5,
    title: "Tower Beam",
    client: "Meridian Build",
    siteLabel: "High-Rise",
    job: "roof",
    crane: "tower",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Tower lift",
    difficulty: 4,
    stage: {
      x: -34,
      z: -4,
      heading: Math.atan2(32, -20),
      theme: "downtown",
      tasks: [
        {
          kind: "beam",
          from: { x: -2, z: -24 },
          to: { x: 36, z: -32, y: 13.45 },
          tol: 0.8,
          target: "roofFrame",
        },
      ],
    },
    brief:
      "One steel beam for the roof line. Drive the tower crane to the beam, raise the mast, and hook it. Carry it to the high-rise and set it on the roof beam seats. The mast is tall, so park close.",
  },
  {
    id: "container-stack",
    no: 6,
    title: "Container Stack",
    client: "Pier 9 Freight",
    siteLabel: "Docks",
    job: "container",
    crane: "heavy",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Stack it up",
    difficulty: 3,
    stage: {
      x: 36,
      z: 6,
      heading: Math.atan2(-24, 26),
      theme: "port",
      tasks: [
        {
          kind: "container",
          from: { x: 12, z: 32 },
          to: { x: -26, z: 12, y: 2.6 },
          tol: 0.7,
          target: "containerStack",
        },
      ],
    },
    brief:
      "Stack the last box at the docks. The container waits on the south pad. Drive to it, hook it, and lift it onto the container that is already in place. Line it up square before you lower it.",
  },
  {
    id: "night-trailer",
    no: 7,
    title: "Night Trailer",
    client: "Pier 9 Freight",
    siteLabel: "Docks",
    job: "container",
    crane: "heavy",
    mode: "easy",
    pace: "steady",
    night: true,
    camera: "wide",
    rank: "Night load",
    difficulty: 3,
    stage: {
      x: 0,
      z: 40,
      heading: Math.atan2(10, -24),
      theme: "harbor",
      tasks: [
        {
          kind: "container",
          from: { x: 10, z: 16 },
          to: { x: 24, z: -22, y: 1.0 },
          tol: 0.7,
          target: "trailer",
        },
      ],
    },
    brief:
      "Last box of the night. The container waits beside the road. Hook it and load it on the flatbed trailer in the dock yard. Set it down soft on the deck.",
  },
  {
    id: "ridge-blade",
    no: 8,
    title: "Ridge Blade",
    client: "Aeolus Wind",
    siteLabel: "Wind Ridge",
    job: "wind",
    crane: "heavy",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Blade set",
    difficulty: 4,
    stage: {
      x: 58,
      z: 92,
      heading: Math.atan2(14, -22),
      theme: "windFarm",
      tasks: [
        {
          kind: "blade",
          from: { x: 72, z: 70 },
          to: { x: 94, z: 88, y: 2.6 },
          tol: 0.9,
          target: "bladeCradle",
        },
      ],
    },
    brief:
      "The turbine blade waits at the delivery cradle on the ridge. Drive out, hook it, and carry it to the blade stand beside the turbine. Lower it into the cradle. The blade is long and flexible, so let it settle first.",
  },
  {
    id: "track-pick",
    no: 9,
    title: "Track Pick",
    client: "Slingline Yard",
    siteLabel: "North Yard",
    job: "tracks",
    crane: "crawler",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Heavy iron",
    difficulty: 5,
    stage: {
      x: 0,
      z: 36,
      heading: 0,
      theme: "railyard",
      tasks: [
        {
          kind: "heavy",
          from: { x: -14, z: -22 },
          to: { x: LOWBOY_BED.x, z: LOWBOY_BED.z, y: LOWBOY_BED.y },
          tol: 0.8,
          target: "lowboyBed",
        },
      ],
    },
    brief:
      "Deliver the crawler on the lowboy. Unload it at the drop pad. Then track to the heavy block on the south pad, rig the boom, and load the block onto the parked lowboy. Fold, track, and rig again to set it down.",
  },
];

export const TOTAL_SHIFTS = SHIFTS.length;

export function shiftById(id: string): ShiftDef {
  return SHIFTS.find((shift) => shift.id === id) ?? SHIFTS[0]!;
}

export function nextShift(id: string): ShiftDef | null {
  const index = SHIFTS.findIndex((shift) => shift.id === id);
  if (index < 0 || index >= SHIFTS.length - 1) return null;
  return SHIFTS[index + 1]!;
}

export function shiftCrane(shift: ShiftDef) {
  return CRANES[shift.crane];
}

export function shiftLoadKind(shift: ShiftDef): LoadKind {
  return levelOf(shift.job).kind;
}

export function shiftSpec(shift: ShiftDef): LoadSpec {
  return loadSpec(shiftLoadKind(shift));
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
