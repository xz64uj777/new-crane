import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Actions } from "./input.ts";
import { CraneSim, LOWBOY_DROP, PADS, type CraneId } from "./sim.ts";
import { SHIFTS, shiftLoadKind, shiftSpec, type ShiftDef } from "./shifts.ts";
import { readSnapshot } from "./snapshot.ts";

const STEP = 1 / 60;
const IDLE: Actions = { steer: 0, trolley: 0, hoist: 0, extend: 0, modeDown: false };

/** Deterministic LCG so the hard-wind shift repeats exactly. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function wrap(angle: number): number {
  let value = angle;
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function prepareShift(shift: ShiftDef): CraneSim {
  const sim = new CraneSim(seeded(20261216));
  sim.mode = shift.mode;
  sim.pace = shift.pace;
  sim.night = shift.night;
  sim.lightsOn = shift.night;
  sim.practiceJob(shift.job, shift.crane, shift.stage);
  sim.mode = shift.mode;
  sim.pace = shift.pace;
  sim.night = shift.night;
  sim.lightsOn = shift.night;
  sim.boardPause = false;
  return sim;
}

/** Drive the carrier to a point and come to a complete stop. Works on the lowboy too. */
function driveTo(sim: CraneSim, tx: number, tz: number, tol = 1.2, maxSeconds = 80): boolean {
  const reverse = sim.hauling;
  for (let i = 0; i < maxSeconds * 60; i += 1) {
    const dx = tx - sim.truckX;
    const dz = tz - sim.truckZ;
    const dist = Math.hypot(dx, dz);
    if (dist < tol && Math.abs(sim.speed) < 0.18) {
      for (let k = 0; k < 20; k += 1) sim.step(STEP, IDLE);
      return Math.hypot(tx - sim.truckX, tz - sim.truckZ) < tol + 1.2;
    }
    const desired = reverse ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
    const diff = wrap(desired - sim.heading);
    let steer = clamp(diff * 2.4, -1, 1);
    if (sim.speed < -0.05) steer = -steer;
    let wantSpeed = Math.min(4.2, dist * 0.6);
    if (dist < 4) wantSpeed = Math.min(wantSpeed, 1.4);
    if (Math.abs(diff) > 0.8) wantSpeed = Math.min(wantSpeed, 1.6);
    let trolley = 0;
    if (sim.speed < wantSpeed - 0.22) trolley = 1;
    else if (sim.speed > wantSpeed + 0.22) trolley = -1;
    sim.step(STEP, { ...IDLE, trolley, steer });
  }
  return false;
}

const PACE = { slow: 0.16, steady: 0.55, fast: 1 } as const;

/** Slew, stretch and pitch inputs that move the hook toward an alignment. */
function controlToward(sim: CraneSim, a: { slew: number; reach: number }): Actions {
  const pace = PACE[sim.pace];
  const maxYaw = 0.55 * pace;
  const maxExt = 3.2 * pace;
  const maxPitch = 0.32 * pace;
  const hard = sim.mode === "hard";
  const actions: Actions = { ...IDLE };
  const radius = Math.max(3, sim.loadChart().radius);
  const yawErr = Math.atan2(a.slew, radius);
  const yawGain = hard ? 2.2 : 1.4;
  const extGain = hard ? 1.7 : 0.9;
  actions.steer = clamp(clamp(yawErr * yawGain, -maxYaw * 0.95, maxYaw * 0.95) / maxYaw, -1, 1);

  // While the slew is still far off, leave the boom radius alone.
  if (Math.abs(a.slew) <= 0.5) {
    const len = sim.baseLen + sim.extension;
    const gain = Math.max(6, len * Math.abs(Math.sin(sim.boomPitch)));
    const pitchInput = clamp(clamp((-a.reach * 0.7) / gain, -maxPitch * 0.9, maxPitch * 0.9) / maxPitch, -1, 1);
    const extInput = clamp(clamp(a.reach * extGain, -maxExt * 0.9, maxExt * 0.9) / maxExt, -1, 1);
    if (a.reach > 0.03) {
      if (sim.extension < sim.extendMax - 0.04) actions.extend = extInput;
      else if (sim.mode === "hard" || sim.boomPitch > 0.79) actions.trolley = pitchInput;
    } else if (a.reach < -0.03) {
      if (sim.extension > 0.04) actions.extend = extInput;
      else actions.trolley = pitchInput;
    }
  }
  return actions;
}

/**
 * Steer/extend/boom controls toward an alignment and wait until the boom is
 * calm. Slew first, then stretch or pull the boom in, so the controller does
 * not wind the boom up while the slew is still travelling.
 */
function alignHorizontal(
  sim: CraneSim,
  align: () => { slew: number; reach: number; hoist: number } | null,
  maxSeconds = 80,
): boolean {
  let stable = 0;
  for (let i = 0; i < maxSeconds * 60; i += 1) {
    const a = align();
    if (!a) return false;
    const hard = sim.mode === "hard";
    const calm = hard
      ? Math.abs(sim.yawRate) < 0.06 && Math.abs(sim.extendRate) < 0.14 && Math.abs(sim.pitchRate) < 0.03
      : Math.abs(sim.yawRate) < 0.02 && Math.abs(sim.extendRate) < 0.05 && Math.abs(sim.pitchRate) < 0.012;
    const tol = hard ? 0.09 : 0.055;
    if (Math.abs(a.slew) <= tol && Math.abs(a.reach) <= tol && calm) {
      stable += 1;
      if (stable >= 10) return true;
    } else {
      stable = 0;
    }
    sim.step(STEP, controlToward(sim, a));
  }
  return false;
}

function pieceTarget(sim: CraneSim, kind: string) {
  const piece = sim.pieces.find((p) => p.kind === kind);
  assert.ok(piece, `stocked ${kind} piece`);
  return piece!;
}

function pickupAlign(sim: CraneSim, x: number, z: number, y: number) {
  const dx = x - sim.hx;
  const dz = z - sim.hz;
  const sin = Math.sin(sim.yaw);
  const cos = Math.cos(sim.yaw);
  return {
    slew: -dx * cos + dz * sin,
    reach: -dx * sin - dz * cos,
    hoist: y - sim.hy,
  };
}

/** Lower the hook onto the target piece, latch it, and hoist it clear of the ground. */
function pickLoad(sim: CraneSim, shift: ShiftDef): void {
  const spec = shiftSpec(shift);
  // Track the wanted load by kind: the nearest piece can be a decoy while the hook travels.
  const piece = pieceTarget(sim, shiftLoadKind(shift));
  const targetY = piece.y + sim.hang;

  let ready = false;
  if (sim.mode === "hard") {
    // Live wind: keep tracking the pickup with the boom while the winch lowers.
    for (let i = 0; i < 60 * 70 && !ready; i += 1) {
      const a = pickupAlign(sim, piece.x, piece.z, targetY);
      if (sim.hookReady && sim.hookLabel === spec.label) {
        ready = true;
        break;
      }
      const actions = controlToward(sim, a);
      if (Math.hypot(a.slew, a.reach) < 0.5) actions.hoist = a.hoist > 0 ? 1 : -1;
      sim.step(STEP, actions);
    }
  } else {
    for (let attempt = 0; attempt < 8 && !ready; attempt += 1) {
      const aligned = alignHorizontal(sim, () => pickupAlign(sim, piece.x, piece.z, targetY));
      assert.ok(aligned, `${shift.id}: could not bring the hook over the pickup (attempt ${attempt + 1})`);
      settle(sim, 0.8);
      let a = pickupAlign(sim, piece.x, piece.z, targetY);
      if (Math.hypot(a.slew, a.reach) > 0.24) continue;
      // The boom is steady over the pickup now: lower with the winch only.
      for (let i = 0; i < 60 * 20; i += 1) {
        a = pickupAlign(sim, piece.x, piece.z, targetY);
        if (sim.hookReady && sim.hookLabel === spec.label) {
          ready = true;
          break;
        }
        if (Math.hypot(a.slew, a.reach) > 0.45) break;
        sim.step(STEP, { ...IDLE, hoist: a.hoist > 0 ? 1 : -1 });
      }
    }
  }
  assert.ok(ready, `${shift.id}: hook never lined up with the ${spec.label} (gap ${sim.hookGap.toFixed(2)} m, hy ${sim.hy.toFixed(2)})`);
  const snap = readSnapshot(sim, shift.id, 0);
  assert.equal(snap.hook.disabled, false, `${shift.id}: Hook button should be enabled when aligned`);
  sim.requestHook();
  assert.equal(sim.attached, true, `${shift.id}: requestHook should attach the load`);

  // Hoist clear of the ground before any slew or fold.
  for (let i = 0; i < 60 * 12; i += 1) {
    if (sim.airborne && sim.hy > targetY + 1.2) break;
    sim.step(STEP, { ...IDLE, hoist: 1 });
  }
  assert.equal(sim.airborne, true, `${shift.id}: load should lift clear of the ground`);
}

/** How far from the load the crane parks to hook it, per crane. */
const PICK_PARK: Record<CraneId, number> = { rental: 4.5, yard: 7, heavy: 7, lattice: 10, tower: 8, crawler: 9 };

/** A working spot a short boom-length from the load, on the side the crane comes from. */
function pickupPark(sim: CraneSim, shift: ShiftDef): { x: number; z: number } {
  const home = PADS[shift.stage.from]!;
  const dx = sim.truckX - home.x;
  const dz = sim.truckZ - home.z;
  const len = Math.hypot(dx, dz) || 1;
  const d = Math.min(PICK_PARK[sim.crane], len);
  return { x: home.x + (dx / len) * d, z: home.z + (dz / len) * d };
}

/** A working spot near the ring, on the side the load comes from. */
function parkingFor(sim: CraneSim, shift: ShiftDef): { x: number; z: number; tol: number } {
  const piece = pieceTarget(sim, sim.load);
  const spot = sim.setSpot();
  const crane: CraneId = shift.crane;
  const dists: Record<CraneId, number> = { rental: 4, yard: 8, heavy: 14, lattice: 18, tower: 10.5, crawler: 11 };
  if (crane === "tower") {
    // The high-rise blocks the pad approach, so park beside the tower on the open side.
    return { x: spot.x - 10.5, z: spot.z, tol: 1.2 };
  }
  const dx = piece.homeX - spot.x;
  const dz = piece.homeZ - spot.z;
  const len = Math.hypot(dx, dz) || 1;
  const d = dists[crane];
  return { x: spot.x + (dx / len) * d, z: spot.z + (dz / len) * d, tol: 1.4 };
}

function settle(sim: CraneSim, seconds = 1.4): void {
  for (let i = 0; i < Math.round(seconds * 60); i += 1) sim.step(STEP, IDLE);
}

function releaseAtRing(sim: CraneSim, shift: ShiftDef): void {
  const snap = readSnapshot(sim, shift.id, 0);
  assert.equal(sim.landed, true, `${shift.id}: load should be landed`);
  assert.ok(
    sim.setSpot().meters < sim.setTolerance,
    `${shift.id}: landed ${sim.setSpot().meters.toFixed(2)} m from ring (limit ${sim.setTolerance})`,
  );
  assert.equal(snap.hook.disabled, false, `${shift.id}: Release should be enabled on the mark`);
  sim.requestRelease();
  assert.equal(sim.phase, "done", `${shift.id}: release on the ring should finish the shift`);
  assert.ok(sim.lastSet, `${shift.id}: result card should have a report`);
}

/** Set a hanging load on the ring from a rig parked in range. */
function setLoad(sim: CraneSim, shift: ShiftDef): void {
  const tolerance = sim.setTolerance;
  const hard = sim.mode === "hard";
  const roof = sim.roofActive;

  if (hard) {
    // Active wind: correct the swing while lowering, and only lower when over the mark.
    for (let i = 0; i < 60 * 150; i += 1) {
      if (sim.landed) break;
      const a = sim.carryAlignment();
      if (!a) break;
      const actions: Actions = { ...IDLE };
      if (a.slew > 0.18) actions.steer = 1;
      else if (a.slew < -0.18) actions.steer = -1;
      if (a.reach > 0.18) {
        if (sim.extension < sim.extendMax - 0.06) actions.extend = 1;
        else actions.trolley = -1;
      } else if (a.reach < -0.18) {
        if (sim.extension > 0.06) actions.extend = -1;
        else actions.trolley = 1;
      }
      const horizontal = Math.hypot(a.slew, a.reach);
      if (horizontal < tolerance * 0.55) {
        if (a.hoist < -0.02) actions.hoist = sim.hookSpeed < 0.42 ? -1 : 0;
        else if (a.hoist > 0.02) actions.hoist = sim.hookSpeed < 0.6 ? 1 : 0;
      }
      sim.step(STEP, actions);
    }
    releaseAtRing(sim, shift);
    return;
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const aligned = alignHorizontal(sim, () => sim.carryAlignment());
    assert.ok(aligned, `${shift.id}: could not line the load up with the ring (attempt ${attempt + 1})`);
    settle(sim, 1.5);

    // If sway carried the load off the mark, line it up again.
    let a = sim.carryAlignment();
    assert.ok(a, `${shift.id}: carry alignment missing`);
    if (Math.hypot(a.slew, a.reach) > tolerance * 0.45) {
      const again = alignHorizontal(sim, () => sim.carryAlignment());
      assert.ok(again, `${shift.id}: could not correct the load over the ring`);
      settle(sim, 1.5);
      a = sim.carryAlignment();
      assert.ok(a);
    }

    const limit = sim.tuning().impact;
    const heavyLimit = (sim.load === "heavy" ? limit / 1.6 : limit) * 0.55;

    // Roof sets may need the load raised to roof height; ground sets lower it.
    if (roof && a.hoist > 0.15) {
      for (let i = 0; i < 60 * 40 && !sim.landed; i += 1) {
        const cur = sim.carryAlignment();
        if (!cur) break;
        const actions: Actions = { ...IDLE };
        if (cur.hoist > -0.02) actions.hoist = 1;
        if (cur.slew > 0.3) actions.steer = 1;
        else if (cur.slew < -0.3) actions.steer = -1;
        if (cur.reach > 0.3 && sim.extension < sim.extendMax - 0.06) actions.extend = 1;
        else if (cur.reach < -0.3 && sim.extension > 0.06) actions.extend = -1;
        sim.step(STEP, actions);
      }
    } else {
      for (let i = 0; i < 60 * 70 && !sim.landed; i += 1) {
        const cur = sim.carryAlignment();
        if (!cur) break;
        const actions: Actions = { ...IDLE };
        // Keep the hook over the mark if it starts to drift.
        if (cur.slew > 0.35) actions.steer = 1;
        else if (cur.slew < -0.35) actions.steer = -1;
        if (cur.reach > 0.35 && sim.extension < sim.extendMax - 0.06) actions.extend = 1;
        else if (cur.reach < -0.35 && sim.extension > 0.06) actions.extend = -1;
        // Pulse the winch down so the touchdown is soft, even for the heavy block.
        // Keep going until the simulator reports touchdown; the load packs in
        // the last few centimetres during the contact step.
        if (cur.hoist < 0.02) actions.hoist = sim.hookSpeed < heavyLimit ? -1 : 0;
        sim.step(STEP, actions);
      }
    }

    if (sim.landed && sim.setSpot().meters < tolerance) {
      releaseAtRing(sim, shift);
      return;
    }
    if (sim.landed) {
      // Landed outside the ring: hoist back up and try again.
      for (let i = 0; i < 60 * 12; i += 1) {
        if (sim.airborne && sim.hy > sim.setSpot().y + sim.hang + 1.8) break;
        sim.step(STEP, { ...IDLE, hoist: 1 });
      }
    }
  }
  assert.fail(`${shift.id}: could not set the load inside the ring`);
}

function playShift(shift: ShiftDef): void {
  const sim = prepareShift(shift);
  const spec = shiftSpec(shift);
  const piece = pieceTarget(sim, sim.load);

  if (sim.hauling) {
    // Lowboy delivery: drive onto the drop pad, stop, unload.
    assert.equal(driveTo(sim, LOWBOY_DROP.x, LOWBOY_DROP.z, 2.2), true, `${shift.id}: lowboy could not reach the drop pad`);
    const haulSnap = readSnapshot(sim, shift.id, 0);
    assert.equal(haulSnap.deploy.group, "LOWBOY");
    assert.equal(haulSnap.deploy.disabled, false, `${shift.id}: Unload should be enabled on the pad`);
    sim.requestDeploy();
    assert.equal(sim.hauling, false, `${shift.id}: unload should put the crawler on site`);
    assert.equal(sim.state, "driving");
  }

  // Every shift but the first starts the crane away from the load: drive up first.
  const parkAtLoad = pickupPark(sim, shift);
  if (Math.hypot(parkAtLoad.x - sim.truckX, parkAtLoad.z - sim.truckZ) > 3) {
    const startSnap = readSnapshot(sim, shift.id, 0);
    assert.equal(startSnap.steps[0]?.label, "Drive to the load");
    assert.equal(startSnap.deploy.disabled, true, `${shift.id}: pads wait until the crane is at the load (${startSnap.cueDetail})`);
    assert.equal(
      driveTo(sim, parkAtLoad.x, parkAtLoad.z, 0.9),
      true,
      `${shift.id}: could not drive to the ${spec.label} (target ${parkAtLoad.x.toFixed(1)}, ${parkAtLoad.z.toFixed(1)})`,
    );
  }

  if (!sim.usesOutriggers()) {
    // Crawler: stop, then rig the boom once the load is in reach.
    settle(sim, 0.6);
    const rigSnap = readSnapshot(sim, shift.id, 0);
    assert.equal(rigSnap.deploy.disabled, false, `${shift.id}: Rig boom should be enabled near the load (${rigSnap.cueDetail})`);
    assert.equal(rigSnap.deploy.group, "BOOM");
    assert.equal(rigSnap.steps[0]?.label, "Rig the boom");
    sim.requestDeploy();
    assert.equal(sim.state, "lifting", `${shift.id}: crawler should rig the boom when stopped`);
  } else {
    const readySnap = readSnapshot(sim, shift.id, 0);
    assert.equal(readySnap.deploy.disabled, false, `${shift.id}: Deploy pads should be enabled at the load (${readySnap.cueDetail})`);
    sim.requestDeploy();
    for (let i = 0; i < 60 * 10 && sim.state !== "lifting"; i += 1) sim.step(STEP, IDLE);
    assert.equal(sim.state, "lifting", `${shift.id}: pads should set and the boom should go live`);
  }

  settle(sim, 1.6);
  pickLoad(sim, shift);
  const snap = readSnapshot(sim, shift.id, 0);
  assert.equal(snap.attached, true);
  assert.equal(snap.hook.label, "Release load");
  assert.equal(snap.steps[1]?.label, "Load on the hook");

  const spot = sim.setSpot();
  const pickupToRing = Math.hypot(piece.homeX - spot.x, piece.homeZ - spot.z);
  // A ring beyond the boom needs a drive with the load; the first shift sets from its first spot.
  const needsDrive = shift.job === "roof" || shift.job === "hvac" || pickupToRing > sim.workReach();
  if (needsDrive) {
    const park = parkingFor(sim, shift);
    assert.equal(snap.lifting, true);
    // Stow pads / fold boom while carrying the load.
    sim.requestDeploy();
    for (let i = 0; i < 60 * 10; i += 1) {
      if ((sim.state as string) === "driving" && sim.deployDir === 0 && sim.outrigger <= 0.05) break;
      sim.step(STEP, IDLE);
    }
    assert.equal(sim.state as string, "driving", `${shift.id}: should stow and drive with the load`);
    const haulSnap = readSnapshot(sim, shift.id, 0);
    assert.equal(haulSnap.steps[0]?.label, "Drive to the ring");
    assert.equal(
      driveTo(sim, park.x, park.z, park.tol),
      true,
      `${shift.id}: could not drive to the ring (target ${park.x.toFixed(1)}, ${park.z.toFixed(1)}, now ${sim.truckX.toFixed(1)}, ${sim.truckZ.toFixed(1)})`,
    );
    const ringSnap = readSnapshot(sim, shift.id, 0);
    assert.equal(ringSnap.deploy.disabled, false, `${shift.id}: pads should be ready at the ring (${ringSnap.cueDetail})`);
    sim.requestDeploy();
    for (let i = 0; i < 60 * 10 && (sim.state as string) !== "lifting"; i += 1) sim.step(STEP, IDLE);
    assert.equal(sim.state as string, "lifting", `${shift.id}: should set up at the ring (${sim.message})`);
    settle(sim, 0.4);
  }

  setLoad(sim, shift);

  const report = sim.lastSet!;
  assert.ok(["S", "A", "B", "C"].includes(report.grade));
  assert.ok(report.off < sim.setTolerance);
  assert.ok(report.impact >= 0 && Number.isFinite(report.impact));
  assert.equal(readSnapshot(sim, shift.id, 0).phase, "done");
  assert.ok(spec.label.length > 0);
}

describe("shift roster", () => {
  it("covers every crane and keeps numbers sequential", () => {
    assert.equal(SHIFTS.length, 9);
    assert.deepEqual(
      SHIFTS.map((shift) => shift.no),
      SHIFTS.map((_, index) => index + 1),
    );
    const cranes = new Set(SHIFTS.map((shift) => shift.crane));
    assert.deepEqual([...cranes].sort(), ["crawler", "heavy", "lattice", "rental", "tower", "yard"]);
    const ids = new Set(SHIFTS.map((shift) => shift.id));
    assert.equal(ids.size, SHIFTS.length);
  });

  it("gives every shift its own start spot, pickup, and ring", () => {
    const starts = new Set(SHIFTS.map((shift) => `${shift.stage.x},${shift.stage.z}`));
    assert.equal(starts.size, SHIFTS.length, "start spots should all differ");
    const pickups = new Set(SHIFTS.slice(1).map((shift) => shift.stage.from));
    assert.equal(pickups.size, SHIFTS.length - 1, "pickup pads should all differ after the warm-up");

    // The warm-up starts at the load. Every other shift drives to the load first.
    const first = prepareShift(SHIFTS[0]!);
    assert.ok(Math.hypot(first.truckX - PADS[SHIFTS[0]!.stage.from]!.x, first.truckZ - PADS[SHIFTS[0]!.stage.from]!.z) <= first.workReach());
    for (const shift of SHIFTS.slice(1)) {
      const sim = prepareShift(shift);
      const pick = PADS[shift.stage.from]!;
      const loadSpan = Math.hypot(pick.x - sim.truckX, pick.z - sim.truckZ);
      assert.ok(loadSpan > sim.workReach(), `${shift.id}: should start out of reach of the load (${loadSpan.toFixed(1)} m vs ${sim.workReach()} m)`);
      if (shift.job === "roof" || shift.job === "hvac") continue;
      const spot = sim.setSpot();
      const ringSpan = Math.hypot(pick.x - spot.x, pick.z - spot.z);
      assert.ok(ringSpan > sim.workReach(), `${shift.id}: ring should be out of reach from the pickup (${ringSpan.toFixed(1)} m)`);
    }
  });

  for (const shift of SHIFTS) {
    it(`completes shift ${String(shift.no).padStart(2, "0")}: ${shift.title} (${shift.crane})`, () => {
      playShift(shift);
    });
  }
});
