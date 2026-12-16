import { levelOf } from "./career.ts";
import type { CraneId, JobId, LoadKind, Mode, Pace } from "./sim.ts";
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
  /** Metres the carrier starts backed away from the stock pickup (long-boom rigs). */
  startBack?: number;
  brief: string;
};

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
    brief:
      "A light steel truss on the rental crane. The boom is short and the load swings fast, so make small moves and let the hook settle before you set it down.",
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
    brief:
      "The pipe sits across the yard. Hook it, hoist it clear, stow the pads, drive to the amber ring, and set up again before you lower it.",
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
    startBack: 1.7,
    brief:
      "A steel beam for the roof line. Hook it, carry it to the high-rise, and set it in the small ring on the roof. Keep the swing down.",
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
    brief:
      "The tower crane goes up before the beam goes over. Drive to the high-rise, raise the mast, and set the beam in the roof ring. The mast is tall, so park close.",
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
    brief:
      "A wide precast panel for the warehouse wall. Hook it, haul it to the amber ring, and set it down flat. Let it settle before the landing.",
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
    brief:
      "Last box of the night. The dock is quiet and the work lights are on. Haul the container to the amber ring and set it down soft.",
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
    brief:
      "A long turbine blade on the ridge. The blade is big and flexible, so let it settle before you lower it into the narrow ring beside the tower.",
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
    brief:
      "Drive the lowboy to the drop pad and unload the crawler. Track closer to the heavy block, stop, and rig the boom. No outriggers on this rig, so set the block in the ring with care.",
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
