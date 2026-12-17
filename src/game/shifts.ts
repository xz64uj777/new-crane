import { levelOf } from "./career.ts";
import type { CraneId, JobId, LoadKind, Mode, Pace, StageSpec } from "./sim.ts";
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
  /** Shift layout: start point, pickup pad, ring pad, and ring radius. */
  stage: StageSpec;
  brief: string;
};

/**
 * Shift 1 is the short warm-up: step off the start spot and set one crate.
 * Shifts 2 to 9 each have their own start, pickup, and ring, laid out so the
 * crane drives to the load, hooks it, and then hauls it to the amber ring.
 */
export const SHIFTS: ShiftDef[] = [
  {
    id: "first-pick",
    no: 1,
    title: "First Pick",
    client: "Harbor Freight Co.",
    siteLabel: "North Yard",
    job: "yard",
    crane: "yard",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Warm-up",
    difficulty: 1,
    stage: { x: 0, z: 0, heading: 0, from: 8, to: 5, ring: 2.4 },
    brief:
      "Deploy the pads, hook the crate, and set it inside the amber ring. Take your time. A steady hook beats a fast one.",
  },
  {
    id: "truss-pick",
    no: 2,
    title: "Truss Pick",
    client: "Canyon Steel",
    siteLabel: "Steel Yard",
    job: "truss",
    crane: "rental",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Light work",
    difficulty: 2,
    stage: { x: 30, z: -12, heading: Math.atan2(-17, 4), from: 1, to: 0, ring: 1.2 },
    brief:
      "Drive to the steel truss on the east staging pad. Hook it, hoist it clear, stow the pads, and carry it to the amber ring across the yard. The boom is short and the load swings fast, so make small moves and let the hook settle.",
  },
  {
    id: "long-haul",
    no: 3,
    title: "Long Haul",
    client: "City Pipeworks",
    siteLabel: "Steel Yard",
    job: "pipe",
    crane: "yard",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Steady",
    difficulty: 2,
    stage: { x: -36, z: -6, heading: Math.PI / 2, from: 8, to: 3, ring: 1.6 },
    brief:
      "Drive in from the west gate to the pipe. Hook it, hoist it clear, stow the pads, drive north to the ring, and set up again before you lower it.",
  },
  {
    id: "top-floor",
    no: 4,
    title: "Top Floor",
    client: "Meridian Build",
    siteLabel: "High-Rise",
    job: "roof",
    crane: "lattice",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Tricky",
    difficulty: 3,
    stage: { x: -30, z: 34, heading: Math.atan2(28, 4), from: 14, to: 0, ring: 0.8 },
    brief:
      "The steel beam waits on the north laydown. Drive to it, hook it, and carry it across the yard to the high-rise. Set it in the small ring on the roof and keep the swing down.",
  },
  {
    id: "tower-set",
    no: 5,
    title: "Tower Set",
    client: "Meridian Build",
    siteLabel: "High-Rise",
    job: "roof",
    crane: "tower",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Tall order",
    difficulty: 4,
    stage: { x: -34, z: -4, heading: Math.atan2(58, -24), from: 13, to: 0, ring: 0.8 },
    brief:
      "The steel beam waits beside the high-rise. Drive over, raise the mast, hook it, and set it in the roof ring. The mast is tall, so park close.",
  },
  {
    id: "panel-set",
    no: 6,
    title: "Panel Set",
    client: "Cedar Block Co.",
    siteLabel: "West Warehouse",
    job: "panel",
    crane: "heavy",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Wide load",
    difficulty: 3,
    stage: { x: 20, z: -20, heading: Math.atan2(-8, 34), from: 2, to: 16, ring: 1.3 },
    brief:
      "Drive up to the bay and hook the wide precast panel. Haul it to the west gate ring and set it down flat. Let it settle before the landing.",
  },
  {
    id: "night-dock",
    no: 7,
    title: "Night Dock",
    client: "Pier 9 Freight",
    siteLabel: "Docks",
    job: "container",
    crane: "heavy",
    mode: "easy",
    pace: "steady",
    night: true,
    camera: "wide",
    rank: "Night shift",
    difficulty: 3,
    stage: { x: 8, z: -24, heading: Math.atan2(6, 62), from: 15, to: 17, ring: 1.4 },
    brief:
      "Last box of the night. The container sits on the north-east laydown. Drive up, hook it, and haul it down to the south dock ring. Set it down soft.",
  },
  {
    id: "ridge-line",
    no: 8,
    title: "Ridge Line",
    client: "Aeolus Wind",
    siteLabel: "Wind Ridge",
    job: "wind",
    crane: "heavy",
    mode: "easy",
    pace: "steady",
    night: false,
    camera: "wide",
    rank: "Long load",
    difficulty: 4,
    stage: { x: 58, z: 92, heading: Math.atan2(29, -13), from: 10, to: 19, ring: 1.4 },
    brief:
      "The turbine blade waits at the delivery cradle on the ridge. Drive out, hook it, and haul it along the ridge to the narrow ring. The blade is long and flexible, so let it settle before you lower it.",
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
    stage: { x: 0, z: 36, heading: 0, from: 12, to: 18, ring: 1.3 },
    brief:
      "Drive the lowboy to the drop pad and unload the crawler. Track to the heavy block on the south pad, rig the boom, then fold, track to the north-east ring, and rig again to set the block with care.",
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
