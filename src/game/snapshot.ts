import { activeOffer } from "./career.ts";
import { loadSpec } from "./loads.ts";
import { LOWBOY_DROP, type CraneSim, type JobPhase, type LoadKind, type Mode } from "./sim.ts";

export type Tone = "ok" | "warn" | "hot" | "neutral";
export type DeployIcon = "down" | "up" | "recover" | "unload";
export type StepState = "done" | "active" | "todo";

export type SnapshotStep = {
  label: string;
  state: StepState;
};

export type Snapshot = {
  shiftId: string;
  elapsed: number;
  phase: JobPhase;
  mode: Mode;
  lifting: boolean;
  driving: boolean;
  attached: boolean;
  flipped: boolean;
  hookReady: boolean;
  deployDir: number;
  outrigger: number;
  speed: number;

  sway: number;
  swayPeak: number;
  swayLevel: "ok" | "warn" | "hot";
  swayPercent: number;
  side: number;
  along: number;

  loadLevel: "ok" | "near" | "over";
  loadPercent: number;
  loadRatio: number;
  demand: number;
  capacity: number;
  radius: number;
  hookSpeed: number;
  wind: { bearing: number; label: string; amp: number } | null;

  objectiveTitle: string;
  objectiveDetail: string;
  steps: SnapshotStep[];

  cueEyebrow: string;
  cueTitle: string;
  cueDetail: string;
  cueTone: Tone;

  deploy: {
    group: string;
    label: string;
    disabled: boolean;
    hint: string;
    icon: DeployIcon;
    tone: Tone;
  };
  hook: {
    label: string;
    disabled: boolean;
    hint: string;
    tone: Tone;
    ready: boolean;
  };

  ringMeters: number;
  ringTolerance: number;
  ringWhere: string;
  /** Piece being worked now, and how many pieces the shift has in total. */
  taskNo: number;
  taskCount: number;

  targetLabel: string;
  targetNoun: string;
  targetWeight: number;
  loadKind: LoadKind;
  message: string;
};

type Alignment = {
  slew: number;
  reach: number;
  hoist: number;
  ready: boolean;
  distance: number;
};

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function fmtMeters(value: number): string {
  const abs = Math.abs(value);
  return abs >= 10 ? `${abs.toFixed(0)} m` : `${abs.toFixed(1)} m`;
}

function wrapAngle(angle: number): number {
  let value = angle;
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

/** Short steering advice for a target offset, relative to drive keys. */
function turnHint(dx: number, dz: number, heading: number, reverse: boolean): string {
  const desired = reverse ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
  const diff = wrapAngle(desired - heading);
  if (Math.abs(diff) < 0.3) return "straight ahead";
  return diff > 0 ? "turn left" : "turn right";
}

function cuesFrom(alignment: Alignment, sim?: CraneSim): string[] {
  const cues: string[] = [];
  if (Math.abs(alignment.slew) > 0.15) {
    cues.push(`${alignment.slew > 0 ? "Slew left" : "Slew right"} ${fmtMeters(alignment.slew)}`);
  }
  if (Math.abs(alignment.reach) > 0.15) {
    if (sim && alignment.reach < 0 && sim.extension <= 0.08) {
      cues.push(`Raise boom ${fmtMeters(alignment.reach)}`);
    } else if (sim && alignment.reach > 0 && sim.extension >= sim.extendMax - 0.06) {
      cues.push(`Lower boom ${fmtMeters(alignment.reach)}`);
    } else {
      cues.push(`${alignment.reach > 0 ? "Boom out" : "Boom in"} ${fmtMeters(alignment.reach)}`);
    }
  }
  if (Math.abs(alignment.hoist) > 0.12) {
    cues.push(`${alignment.hoist > 0 ? "Hoist up" : "Hoist down"} ${fmtMeters(alignment.hoist)}`);
  }
  return cues;
}

/**
 * Read the simulator into a compact display model. The simulator owns all
 * motion and scoring; this only turns its state into instructions, button
 * labels, and gauge values for the new overlay.
 */
export function readSnapshot(sim: CraneSim, shiftId: string, elapsed: number): Snapshot {
  const offer = activeOffer(sim.career);
  const spec = loadSpec(offer.kind);
  const spot = sim.setSpot();
  const goal = spot.goal;
  const short = spot.short;
  const taskCount = sim.stage ? Math.max(1, sim.stage.tasks.length) : 1;
  const taskNo = sim.stage ? Math.min(taskCount, sim.taskIndex + 1) : 1;
  const chart = sim.loadChart();

  const lifting = sim.state === "lifting" && !sim.hauling;
  const driving = !lifting && !sim.hauling;
  const attached = sim.attached;
  const flipped = sim.flipped;
  const phase = sim.phase;
  const broke = phase === "broke";
  const done = phase === "done";

  const ringMeters = spot.meters;
  const tolerance = sim.setTolerance;
  const targetPiece = sim.pieces.find((piece) => piece.kind === offer.kind) ?? sim.pieces[0];
  const latchedKindMatches = sim.hookLabel === spec.label;
  const carryAlign = attached ? (sim.carryAlignment() as Alignment | null) : null;

  let hookAlign: Alignment | null = null;
  if (targetPiece) {
    const dx = targetPiece.x - sim.hx;
    const dz = targetPiece.z - sim.hz;
    const sin = Math.sin(sim.yaw);
    const cos = Math.cos(sim.yaw);
    const vertical = targetPiece.y + sim.hang - sim.hy;
    hookAlign = {
      slew: -dx * cos + dz * sin,
      reach: -dx * sin - dz * cos,
      hoist: vertical,
      ready: sim.hookReady && latchedKindMatches,
      distance: Math.hypot(dx, vertical, dz),
    };
  }

  const sway = sim.swayDeg;
  const swayLevel: "ok" | "warn" | "hot" = sway < 5 ? "ok" : sway < 10 ? "warn" : "hot";
  const swayPercent = clamp((sway / 20) * 100, 0, 100);
  const loadLevel = lifting ? sim.limitState : "ok";
  const loadRatio = lifting ? chart.ratio : 0;
  const loadPercent = Math.round(clamp(loadRatio, 0, 2) * 100);
  const wind =
    sim.mode === "hard"
      ? {
          bearing: (Math.atan2(sim.windX, -sim.windZ) * 180) / Math.PI,
          label: sim.windAmp < 0.8 ? "Light" : sim.windAmp < 1.15 ? "Steady" : "Gusty",
          amp: sim.windAmp,
        }
      : null;

  const usesOutriggers = sim.usesOutriggers();
  const workReach = sim.workReach();
  const dropMeters = Math.hypot(sim.truckX - LOWBOY_DROP.x, sim.truckZ - LOWBOY_DROP.z);
  const onDropPad = dropMeters < 7;
  const rigOrigin = sim.rigOrigin();
  const rigFace = sim.bodyHeading();
  const slewX = rigOrigin.x - sim.mountBack * Math.sin(rigFace);
  const slewZ = rigOrigin.z - sim.mountBack * Math.cos(rigFace);
  const loadFromSlew = targetPiece ? Math.hypot(targetPiece.x - slewX, targetPiece.z - slewZ) : 0;
  const crawlerInReach = usesOutriggers || loadFromSlew <= workReach;
  const atLoad = loadFromSlew <= workReach;
  const ringFromSlew = Math.hypot(spot.x - slewX, spot.z - slewZ);
  const ringInReach = ringFromSlew <= workReach;
  const aimX = spot.x - sim.truckX;
  const aimZ = spot.z - sim.truckZ;
  const driveTurn = turnHint(aimX, aimZ, sim.heading, false);
  const loadTurn = targetPiece
    ? turnHint(targetPiece.x - sim.truckX, targetPiece.z - sim.truckZ, sim.heading, false)
    : "straight ahead";

  // The three-step checklist shown on the paper work order.
  const setupDone = lifting || done;
  const needsMove = lifting && !attached && !atLoad && !done && !broke;
  let setupLabel = usesOutriggers ? "Set up the crane" : "Rig the boom";
  if (sim.hauling) setupLabel = "Deliver the crawler";
  else if (setupDone) setupLabel = usesOutriggers ? "Crane set up" : "Boom live";
  else if (attached) {
    setupLabel =
      ringInReach && Math.abs(sim.speed) <= 0.2 && sim.deployDir === 0
        ? usesOutriggers
          ? `Deploy pads at the ${short}`
          : `Rig boom at the ${short}`
        : `Drive to the ${short}`;
  } else if (sim.deployDir < 0) {
    setupLabel = "Stow the pads";
  } else if (!atLoad) {
    setupLabel = "Drive to the load";
  }
  const hookDone = attached || done;
  const steps: SnapshotStep[] = [
    {
      label: needsMove ? "Drive to the load" : setupLabel,
      state: setupDone && !needsMove ? "done" : "active",
    },
    {
      label: hookDone ? "Load on the hook" : `Hook the ${spec.noun}`,
      state: hookDone ? "done" : lifting && !needsMove ? "active" : "todo",
    },
    {
      label: done ? (taskCount > 1 ? "All loads set" : "Load set") : spot.step,
      state: done ? "done" : hookDone && lifting ? "active" : "todo",
    },
  ];

  let cueEyebrow = "SETUP";
  let cueTitle = "Set up the crane";
  let cueDetail = "Press Deploy pads to level the rig and bring the boom online.";
  let cueTone: Tone = "neutral";
  let objectiveTitle = "Set up the crane";
  let objectiveDetail = "Stop, then deploy the outriggers.";

  let deployGroup = usesOutriggers ? "OUTRIGGERS" : "BOOM";
  let deployLabel = usesOutriggers ? "Deploy pads" : "Rig boom";
  let deployDisabled = false;
  let deployHint = "Press Enter or tap Deploy pads.";
  let deployIcon: DeployIcon = usesOutriggers ? "down" : "up";
  let deployTone: Tone = "neutral";

  let hookLabel = attached ? "Release load" : "Hook load";
  let hookDisabled = true;
  let hookHint = "Set up the crane first.";
  let hookTone: Tone = "neutral";
  let hookReady = false;

  if (done) {
    cueEyebrow = "SHIFT COMPLETE";
    cueTitle = taskCount > 1 ? "All loads set" : "Load set";
    cueDetail = "The result card has the numbers.";
    cueTone = "ok";
    objectiveTitle = cueTitle;
    objectiveDetail = "Clean work.";
    deployDisabled = true;
    deployHint = "Shift complete.";
    hookDisabled = true;
    hookHint = "Shift complete.";
  } else if (flipped) {
    cueEyebrow = "RECOVER";
    cueTitle = "Crane tipped";
    cueDetail = "Press Recover crane. Keep the boom higher and the load closer next time.";
    cueTone = "hot";
    objectiveTitle = "Recover the crane";
    objectiveDetail = "Stand the crane back up, then set up again.";
    deployLabel = "Recover crane";
    deployDisabled = false;
    deployHint = "Stand the crane back up.";
    deployIcon = "recover";
    deployTone = "hot";
    hookDisabled = true;
    hookHint = "Recover the crane first.";
  } else if (broke) {
    cueEyebrow = "RESET";
    cueTitle = "Sling parted";
    cueDetail = "Hold steady. The load is being reset. Lower it gently next time.";
    cueTone = "hot";
    objectiveTitle = "Load reset";
    objectiveDetail = "Take the next pick slower.";
    deployLabel = "Resetting…";
    deployDisabled = true;
    deployHint = "Wait for the reset.";
    deployIcon = "down";
    hookDisabled = true;
    hookHint = "Wait for the reset.";
  } else if (sim.hauling) {
    const moving = Math.abs(sim.speed) > 0.2;
    const dx = LOWBOY_DROP.x - sim.truckX;
    const dz = LOWBOY_DROP.z - sim.truckZ;
    const turn = turnHint(dx, dz, sim.heading, true);
    deployGroup = "LOWBOY";
    deployLabel = "Unload crawler";
    deployIcon = "unload";
    if (moving) {
      cueEyebrow = "LOWBOY";
      cueTitle = onDropPad ? "Stop on the marked pad" : "Drive to the drop pad";
      cueDetail = onDropPad
        ? "Ease off the drive keys and stop on the amber pad, then unload."
        : `${Math.round(dropMeters)} m to the drop pad · ${turn} · W/S drive · A/D steer`;
      cueTone = onDropPad ? "ok" : "neutral";
      objectiveTitle = "Deliver the crawler";
      objectiveDetail = onDropPad
        ? "Stop on the pad, then unload."
        : `Drive ${Math.round(dropMeters)} m to the amber drop pad.`;
      deployDisabled = true;
      deployHint = "Stop the lowboy first.";
    } else if (onDropPad) {
      cueEyebrow = "LOWBOY";
      cueTitle = "Unload the crawler";
      cueDetail = "The lowboy is on the pad. Press Unload crawler.";
      cueTone = "ok";
      objectiveTitle = "Unload the crawler";
      objectiveDetail = "Press Unload crawler.";
      deployDisabled = false;
      deployHint = "Press Enter or tap Unload crawler.";
    } else {
      cueEyebrow = "LOWBOY";
      cueTitle = "Drive to the drop pad";
      cueDetail = `${Math.round(dropMeters)} m away · ${turn}. Hold W to drive, A/D to steer.`;
      cueTone = "warn";
      objectiveTitle = "Drive to the drop pad";
      objectiveDetail = `${Math.round(dropMeters)} m to the amber pad. Stop there to unload.`;
      deployDisabled = true;
      deployHint = "Park on the amber pad first.";
    }
    hookDisabled = true;
    hookHint = "Unload the crawler first.";
  } else if (driving) {
    deployLabel = "Deploy pads";
    deployIcon = "down";
    deployTone = "neutral";
    if (sim.deployDir > 0) {
      cueEyebrow = "SETTING PADS";
      cueTitle = "Setting the pads";
      cueDetail = "Outriggers are moving out. Hold tight.";
      objectiveTitle = attached ? "Setting up at the ring" : "Setting up the crane";
      objectiveDetail = "Outriggers are moving out.";
      deployLabel = "Setting pads…";
      deployDisabled = true;
      deployHint = "Wait for the pads to reach the ground.";
      hookDisabled = true;
      hookHint = "Wait for the pads.";
    } else if (sim.deployDir < 0) {
      cueEyebrow = "STOWING PADS";
      cueTitle = "Stowing the pads";
      cueDetail = attached
        ? "The load stays on the hook while the pads fold."
        : "Outriggers are folding up. Hold tight.";
      objectiveTitle = attached ? "Stowing to drive" : "Stowing the pads";
      objectiveDetail = "Outriggers are folding up.";
      deployLabel = "Stowing pads…";
      deployDisabled = true;
      deployHint = "Wait for the pads to stow.";
      hookDisabled = true;
      hookHint = "Wait for the pads to stow.";
    } else {
      const moving = Math.abs(sim.speed) > 0.2;
      if (attached) {
        hookLabel = "Release load";
        hookHint = `Set up the rig at the ${short} before lowering.`;
        if (usesOutriggers) {
          deployLabel = "Deploy pads";
          deployIcon = "down";
          deployGroup = "OUTRIGGERS";
        } else {
          deployLabel = "Rig boom";
          deployIcon = "up";
          deployGroup = "BOOM";
        }
        if (moving) {
          cueEyebrow = "HAULING";
          cueTitle = !ringInReach ? `Drive to the ${short}` : `Ease off near the ${short}`;
          cueDetail = `${Math.max(0, Math.round(ringMeters))} m from hook to ${short} · ${driveTurn} · W/S drive · A/D steer`;
          objectiveTitle = `Haul to the ${short}`;
          objectiveDetail = "Drive close, stop, then set up the rig.";
          deployDisabled = true;
          deployHint = "Stop the crane first.";
        } else if (!ringInReach) {
          cueEyebrow = "OUT OF REACH";
          cueTitle = `Keep moving toward the ${short}`;
          cueDetail = `${Math.max(0, Math.round(ringMeters))} m to go · ${driveTurn}. Drive closer, stop, then ${usesOutriggers ? "deploy the pads" : "rig the boom"}.`;
          cueTone = "warn";
          objectiveTitle = `Haul to the ${short}`;
          objectiveDetail = `${Math.max(0, Math.round(ringMeters))} m to go. Drive closer, then stop.`;
          deployDisabled = true;
          deployHint = usesOutriggers ? `Only deploy once the ${short} is in reach.` : "Track closer, then rig the boom.";
        } else {
          cueEyebrow = "IN RANGE";
          cueTitle = usesOutriggers ? "Set the pads" : "Rig the boom";
          cueDetail = usesOutriggers
            ? "Press Deploy pads to bring the boom online, then lower the load."
            : "Press Rig boom to bring the boom live, then lower the load.";
          cueTone = "ok";
          objectiveTitle = usesOutriggers ? `Set up at the ${short}` : `Rig at the ${short}`;
          objectiveDetail = usesOutriggers ? "Deploy the pads to finish the carry." : "Rig the boom to finish the carry.";
        }
      } else if (!usesOutriggers) {
        hookLabel = "Hook load";
        hookHint = "Rig the boom first.";
        deployGroup = "BOOM";
        deployLabel = "Rig boom";
        deployIcon = "up";
        if (moving) {
          cueEyebrow = "TRACKING";
          cueTitle = crawlerInReach ? "Ease off to park" : "Track closer to the load";
          cueDetail = crawlerInReach
            ? "Release the drive keys and stop. Then rig the boom."
            : `${Math.round(loadFromSlew)} m to the load · ${loadTurn}. Drive closer, then stop.`;
          objectiveTitle = crawlerInReach ? "Ease off to park" : "Track closer to the load";
          objectiveDetail = crawlerInReach ? "Stop to rig the boom." : "Drive closer to the load, then stop.";
          deployDisabled = true;
          deployHint = "Stop the crawler first.";
        } else if (!crawlerInReach) {
          cueEyebrow = "DRIVE";
          cueTitle = "Track closer to the load";
          cueDetail = `${Math.round(loadFromSlew)} m to the load · ${loadTurn} · W/S drive · A/D steer`;
          cueTone = "neutral";
          objectiveTitle = "Drive to the load";
          objectiveDetail = `Get within ${Math.round(workReach)} m of the load, then stop.`;
          deployDisabled = true;
          deployHint = "Move closer to the load first.";
        } else {
          cueEyebrow = "ON TRACKS";
          cueTitle = "Rig the boom";
          cueDetail = "No outriggers on the crawler. Press Rig boom to go live.";
          objectiveTitle = "Rig the boom";
          objectiveDetail = "Press Rig boom to raise the boom.";
          deployHint = "Press Enter or tap Rig boom.";
        }
      } else {
        hookLabel = "Hook load";
        hookHint = "Deploy the pads first.";
        if (moving) {
          if (!atLoad) {
            cueEyebrow = "DRIVING";
            cueTitle = `Drive to the ${spec.noun}`;
            cueDetail = `${Math.round(loadFromSlew)} m to the load · ${loadTurn} · W/S drive · A/D steer`;
            objectiveTitle = "Drive to the load";
            objectiveDetail = `Drive ${Math.round(loadFromSlew)} m to the ${spec.noun}, then stop.`;
            deployDisabled = true;
            deployHint = "Stop the crane first.";
            hookHint = "Drive to the load first.";
          } else {
            cueEyebrow = "DRIVING";
            cueTitle = "Ease off to park";
            cueDetail = "Release the drive keys. The pads only deploy when stopped.";
            objectiveTitle = "Ease off to park";
            objectiveDetail = "The pads only deploy when stopped.";
            deployDisabled = true;
            deployHint = "Stop the crane first.";
          }
        } else if (!atLoad) {
          cueEyebrow = "DRIVE";
          cueTitle = `Drive to the ${spec.noun}`;
          cueDetail = `${Math.round(loadFromSlew)} m to the load · ${loadTurn} · W/S drive · A/D steer`;
          cueTone = "neutral";
          objectiveTitle = "Drive to the load";
          objectiveDetail = `Get within ${Math.round(workReach)} m of the ${spec.noun}, then stop.`;
          deployDisabled = true;
          deployHint = "Drive closer to the load first.";
          hookHint = "Drive to the load first.";
        } else {
          cueEyebrow = "SETUP";
          cueTitle = "Set up the crane";
          cueDetail = "Press Deploy pads to level the rig and bring the boom online.";
          objectiveTitle = "Set up the crane";
          objectiveDetail = "Stop, then deploy the outriggers.";
        }
      }
    }
  } else if (lifting) {
    deployLabel = usesOutriggers ? "Stow pads" : "Fold boom";
    deployIcon = usesOutriggers ? "up" : "down";
    deployGroup = usesOutriggers ? "OUTRIGGERS" : "BOOM";
    deployDisabled = false;
    deployHint = usesOutriggers
      ? attached
        ? "Stow the pads to drive with the load."
        : "Fold the outriggers to drive."
      : attached
        ? "Fold the boom to track with the load."
        : "Fold the boom to track.";
    deployTone = "neutral";

    if (attached) {
      hookLabel = "Release load";
      hookDisabled = true;
      hookHint = `Lower it ${goal} first.`;
      if (sim.landed) {
        if (ringMeters < tolerance) {
          cueEyebrow = "ON THE MARK";
          cueTitle = "Release the load";
          cueDetail = `It is ${goal}. Press Release load to finish the set.`;
          cueTone = "ok";
          objectiveTitle = "On the mark";
          objectiveDetail = "Press Release load to finish.";
          hookDisabled = false;
          hookHint = "Press Space or tap Release load.";
          hookTone = "ok";
        } else {
          cueEyebrow = "OUTSIDE THE MARK";
          cueTitle = "Hoist and reposition";
          cueDetail = `You are ${fmtMeters(ringMeters - tolerance)} outside. Raise the hook, move over the ${short}, and lower again.`;
          cueTone = "warn";
          objectiveTitle = "Outside the mark";
          objectiveDetail = `Hoist, move over the ${short}, and lower again.`;
          hookHint = `Move over the ${short} first.`;
        }
      } else if (!ringInReach) {
        cueEyebrow = "LONG CARRY";
        cueTitle = `Move it to the ${short}`;
        cueDetail = usesOutriggers
          ? `Hoist it clear, stow the pads, drive toward the ${short}, then set up again.`
          : `Hoist it clear, fold the boom, track toward the ${short}, then rig again.`;
        cueTone = "neutral";
        objectiveTitle = `Carry to the ${short}`;
        objectiveDetail = usesOutriggers ? `Stow, drive, and set up near the ${short}.` : `Fold, track, and rig near the ${short}.`;
      } else if (carryAlign) {
        if (carryAlign.ready) {
          cueEyebrow = "OVER THE MARK";
          cueTitle = "Lower gently";
          cueDetail =
            Math.abs(carryAlign.hoist) > 0.2
              ? `${carryAlign.hoist < 0 ? "Hoist down" : "Hoist up"} ${fmtMeters(carryAlign.hoist)} and set it down soft.`
              : `Ease it down onto the ${short}.`;
          cueTone = "ok";
          objectiveTitle = "Over the mark";
          objectiveDetail = "Lower gently and release on the mark.";
        } else {
          const cues = cuesFrom(carryAlign, sim);
          cueEyebrow = "LINE IT UP";
          cueTitle = `Carry to the ${short}`;
          cueDetail = cues.length > 0 ? cues.join(" · ") : `Ease the hook over the ${short}.`;
          cueTone = "neutral";
          objectiveTitle = `Carry to the ${short}`;
          objectiveDetail = `Move over the ${short} and lower gently.`;
        }
      }
    } else if (!atLoad) {
      // Next piece of a multi-piece shift waits out of reach: stow, then drive.
      hookLabel = "Hook load";
      hookDisabled = true;
      hookHint = `Drive to the ${spec.noun} first.`;
      cueEyebrow = "NEXT PICK";
      cueTitle = usesOutriggers ? "Stow pads, drive to the load" : "Fold boom, track to the load";
      cueDetail = `${Math.round(loadFromSlew)} m to the ${spec.noun} · ${loadTurn}. ${usesOutriggers ? "Press Stow pads, then drive." : "Press Fold boom, then track."}`;
      cueTone = "neutral";
      objectiveTitle = "Drive to the next load";
      objectiveDetail = `${Math.round(loadFromSlew)} m to the ${spec.noun}.`;
    } else {
      hookLabel = "Hook load";
      hookDisabled = true;
      hookHint = "Line up the hook with the load first.";
      if (sim.hookReady && latchedKindMatches) {
        hookDisabled = false;
        hookHint = "Press Space or tap Hook load.";
        hookTone = "ok";
        hookReady = true;
        cueEyebrow = "READY TO HOOK";
        cueTitle = `Hook the ${spec.noun}`;
        cueDetail = "The hook is lined up. Press Hook load.";
        cueTone = "ok";
      } else if (sim.hookReady && !latchedKindMatches) {
        cueEyebrow = "DECOY";
        cueTitle = "That is not the load";
        cueDetail = `Line up with the ${spec.noun} under the amber marker.`;
        cueTone = "warn";
      } else if (hookAlign) {
        const cues = cuesFrom(hookAlign, sim);
        cueEyebrow = "LINE UP";
        cueTitle = cues.length === 0 ? "Almost there" : "Ease the hook over the load";
        cueDetail = cues.length > 0 ? cues.join(" · ") : `Lower the hook onto the ${spec.noun}.`;
        cueTone = "neutral";
      }
      objectiveTitle = `Hook the ${spec.noun}`;
      objectiveDetail = "Line up with the amber marker and lower the hook.";
    }

    if (sim.safetyLock) {
      cueEyebrow = "SAFETY STOP";
      cueTitle = "Boom angle too low";
      cueDetail = "Hold W to raise the boom above 44° and clear the stop.";
      cueTone = "warn";
      objectiveTitle = "Clear the safety stop";
      objectiveDetail = "Hold W to raise the boom above 44°.";
    }
  }

  return {
    shiftId,
    elapsed,
    phase,
    mode: sim.mode,
    lifting,
    driving,
    attached,
    flipped,
    hookReady,
    deployDir: sim.deployDir,
    outrigger: sim.outrigger,
    speed: sim.speed,
    sway,
    swayPeak: sim.peakSway,
    swayLevel,
    swayPercent,
    side: sim.side,
    along: sim.along,
    loadLevel,
    loadPercent,
    loadRatio,
    demand: chart.demand,
    capacity: chart.capacity,
    radius: chart.radius,
    hookSpeed: lifting ? sim.hookSpeed : 0,
    wind,
    objectiveTitle,
    objectiveDetail,
    steps,
    cueEyebrow,
    cueTitle,
    cueDetail,
    cueTone,
    deploy: { group: deployGroup, label: deployLabel, disabled: deployDisabled, hint: deployHint, icon: deployIcon, tone: deployTone },
    hook: { label: hookLabel, disabled: hookDisabled, hint: hookHint, tone: hookTone, ready: hookReady },
    ringMeters,
    ringTolerance: tolerance,
    ringWhere: spot.where,
    taskNo,
    taskCount,
    targetLabel: spec.label,
    targetNoun: spec.noun,
    targetWeight: spec.weight,
    loadKind: offer.kind,
    message: sim.message,
  };
}
