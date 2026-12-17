import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Actions } from "./input.ts";
import { CraneSim, LOWBOY_DROP, type CraneId, type TargetStyle } from "./sim.ts";
import { SHIFTS, shiftLoadKind, shiftSpec, type ShiftDef } from "./shifts.ts";
import { readSnapshot } from "./snapshot.ts";

const STEP = 1 / 60;
const IDLE: Actions = { steer: 0, trolley: 0, hoist: 0, extend: 0, modeDown: false };

/** Deterministic LCG so repeated runs behave exactly the same. */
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

function settle(sim: CraneSim, seconds = 1.4): void {
  for (let i = 0; i < Math.round(seconds * 60); i += 1) sim.step(STEP, IDLE);
}

/** Distance from the crane's slewing axis to a ground point. */
function fromSlew(sim: CraneSim, x: number, z: number): number {
  const origin = sim.rigOrigin();
  const face = sim.bodyHeading();
  const sx = origin.x - sim.mountBack * Math.sin(face);
  const sz = origin.z - sim.mountBack * Math.cos(face);
  return Math.hypot(x - sx, z - sz);
}

/** How far from a target the crane parks to work it, per crane. */
const PICK_PARK: Record<CraneId, number> = { rental: 4.5, yard: 7, heavy: 7, lattice: 10, tower: 8, crawler: 9 };
const SET_PARK: Record<CraneId, number> = { rental: 4, yard: 7, heavy: 13, lattice: 16, tower: 9, crawler: 10 };

function inBounds(shift: ShiftDef, x: number, z: number): boolean {
  if (shift.job === "wind") return x >= 60 && x <= 124 && z >= 54 && z <= 126;
  return x >= -44 && x <= 44 && z >= -44 && z <= 44;
}

/** Candidate parking spots around a point, nearest the preferred side first. */
function parkCandidates(sim: CraneSim, shift: ShiftDef, tx: number, tz: number, radius: number, prefer: { x: number; z: number }) {
  const base = Math.atan2(prefer.x - tx, prefer.z - tz);
  const offsets = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.2, -2.2, 2.8, -2.8, Math.PI];
  const spots: { x: number; z: number }[] = [];
  for (const r of [radius, radius + 1.2, radius - 1.2]) {
    for (const off of offsets) {
      const a = base + off;
      const x = tx + Math.sin(a) * r;
      const z = tz + Math.cos(a) * r;
      if (sim.isBlocked(x, z) || !inBounds(shift, x, z)) continue;
      spots.push({ x, z });
    }
  }
  return spots;
}

/** Drive to the first parking spot where the point is in working reach. */
function driveIntoReach(
  sim: CraneSim,
  shift: ShiftDef,
  tx: number,
  tz: number,
  radius: number,
  prefer: { x: number; z: number },
  label: string,
): void {
  const candidates = parkCandidates(sim, shift, tx, tz, radius, prefer);
  assert.ok(candidates.length > 0, `${shift.id}: no parking spot near the ${label} (${tx.toFixed(1)}, ${tz.toFixed(1)})`);
  for (const spot of candidates.slice(0, 10)) {
    const parked = driveTo(sim, spot.x, spot.z, 1.1);
    if (!parked) continue;
    if (fromSlew(sim, tx, tz) <= sim.workReach()) return;
  }
  assert.fail(
    `${shift.id}: could not park within reach of the ${label} (${tx.toFixed(1)}, ${tz.toFixed(1)}); now ${sim.truckX.toFixed(1)}, ${sim.truckZ.toFixed(1)}`,
  );
}

/** Stop the rig and stow the pads (or fold the crawler boom) so it can drive. */
function stowForDrive(sim: CraneSim, shift: ShiftDef): void {
  if (sim.state === "driving" && sim.deployDir === 0 && sim.outrigger <= 0.05) return;
  if (sim.deployDir === 0) sim.requestDeploy();
  for (let i = 0; i < 60 * 14; i += 1) {
    if (sim.state === "driving" && sim.deployDir === 0 && sim.outrigger <= 0.05) break;
    sim.step(STEP, IDLE);
  }
  assert.equal(sim.state as string, "driving", `${shift.id}: should stow and be ready to drive (${sim.message})`);
}

function rigUp(sim: CraneSim, shift: ShiftDef): void {
  if (sim.state === "lifting") return;
  settle(sim, 0.8);
  const snap = readSnapshot(sim, shift.id, 0);
  assert.equal(snap.deploy.disabled, false, `${shift.id}: setup should be enabled here (${snap.cueDetail})`);
  sim.requestDeploy();
  for (let i = 0; i < 60 * 12 && (sim.state as string) !== "lifting"; i += 1) sim.step(STEP, IDLE);
  assert.equal(sim.state as string, "lifting", `${shift.id}: should set up here (${sim.message})`);
  settle(sim, 1.4);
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

/** Lower the hook onto the current task's piece, latch it, and hoist it clear. */
function pickLoad(sim: CraneSim, shift: ShiftDef): void {
  const task = sim.stageTask();
  assert.ok(task, `${shift.id}: active task`);
  const spec = shiftSpec(shift);
  const piece = sim.pieces.find((p) => p.kind === task.kind);
  assert.ok(piece, `${shift.id}: stocked ${task.kind} piece`);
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

function releaseOnTarget(sim: CraneSim, shift: ShiftDef, index: number): void {
  const task = sim.stageTask();
  assert.ok(task, `${shift.id}: task to release`);
  const snap = readSnapshot(sim, shift.id, 0);
  assert.equal(sim.landed, true, `${shift.id}: load should be landed`);
  assert.ok(
    sim.setSpot().meters < sim.setTolerance,
    `${shift.id}: landed ${sim.setSpot().meters.toFixed(2)} m from the ${snap.ringWhere} (limit ${sim.setTolerance})`,
  );
  assert.equal(snap.hook.disabled, false, `${shift.id}: Release should be enabled on the mark`);
  sim.requestRelease();
  assert.equal(sim.attached, false, `${shift.id}: release should unhook the load`);
  const total = shift.stage.tasks.length;
  if (index + 1 < total) {
    assert.equal(sim.taskIndex, index + 1, `${shift.id}: next piece should be queued`);
    assert.notEqual(sim.phase, "done", `${shift.id}: shift should continue after piece ${index + 1}`);
    assert.equal(sim.placed.length, index + 1, `${shift.id}: set piece should stay on its target`);
  } else {
    assert.equal(sim.phase, "done", `${shift.id}: last release should finish the shift`);
    assert.ok(sim.lastSet, `${shift.id}: result card should have a report`);
    assert.equal(sim.placed.length, total, `${shift.id}: every piece should be placed`);
  }
}

/** Set the hanging load on the current task's target from a rig parked in range. */
function setLoad(sim: CraneSim, shift: ShiftDef, index: number): void {
  const tolerance = sim.setTolerance;
  const hard = sim.mode === "hard";
  const spot = sim.setSpot();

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
    releaseOnTarget(sim, shift, index);
    return;
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const aligned = alignHorizontal(sim, () => sim.carryAlignment());
    assert.ok(aligned, `${shift.id}: could not line the load up with the ${spot.short} (attempt ${attempt + 1})`);
    settle(sim, 1.5);

    // If sway carried the load off the mark, line it up again.
    let a = sim.carryAlignment();
    assert.ok(a, `${shift.id}: carry alignment missing`);
    if (Math.hypot(a.slew, a.reach) > tolerance * 0.45) {
      const again = alignHorizontal(sim, () => sim.carryAlignment());
      assert.ok(again, `${shift.id}: could not correct the load over the ${spot.short}`);
      settle(sim, 1.5);
      a = sim.carryAlignment();
      assert.ok(a);
    }

    // A raised target (roof, stack, cradle, trailer) may need the load raised;
    // ground targets and racks lower it.
    if (spot.y > 0.3 && a.hoist > 0.15) {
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
      const limit = sim.tuning().impact;
      const heavyLimit = (sim.load === "heavy" ? limit / 1.6 : limit) * 0.55;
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
        if (cur.hoist < 0.02) actions.hoist = sim.hookSpeed < heavyLimit ? -1 : 0;
        sim.step(STEP, actions);
      }
    }

    if (sim.landed && sim.setSpot().meters < tolerance) {
      releaseOnTarget(sim, shift, index);
      return;
    }
    if (sim.landed) {
      // Landed outside the mark: hoist back up and try again.
      for (let i = 0; i < 60 * 12; i += 1) {
        if (sim.airborne && sim.hy > sim.setSpot().y + sim.hang + 1.8) break;
        sim.step(STEP, { ...IDLE, hoist: 1 });
      }
    }
  }
  assert.fail(`${shift.id}: could not set the load on the ${spot.short}`);
}

function playShift(shift: ShiftDef): void {
  const sim = prepareShift(shift);
  const spec = shiftSpec(shift);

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

  const total = shift.stage.tasks.length;
  for (let index = 0; index < total; index += 1) {
    const task = sim.stageTask();
    assert.ok(task, `${shift.id}: task ${index + 1} should exist`);
    assert.equal(task.kind, shiftLoadKind(shift), `${shift.id}: task kind should match the shift load`);
    assert.equal(sim.taskIndex, index);

    const piece = sim.pieces.find((p) => p.kind === task.kind);
    assert.ok(piece, `${shift.id}: piece for task ${index + 1} should be stocked`);
    assert.ok(
      Math.hypot(piece.x - task.from.x, piece.z - task.from.z) < 0.01,
      `${shift.id}: piece ${index + 1} should wait at its pickup spot`,
    );

    // The first task starts away from the load on shifts 2..8: drive up first.
    if (index === 0 && sim.state === "driving" && fromSlew(sim, piece.x, piece.z) > sim.workReach()) {
      const startSnap = readSnapshot(sim, shift.id, 0);
      assert.equal(startSnap.steps[0]?.label, "Drive to the load");
      assert.equal(startSnap.deploy.disabled, true, `${shift.id}: pads wait until the crane is at the load (${startSnap.cueDetail})`);
    }

    const pickupInReach = () => fromSlew(sim, piece.x, piece.z) <= sim.workReach();
    if (sim.state === "lifting" && !pickupInReach()) stowForDrive(sim, shift);
    if (sim.state === "driving") {
      if (!pickupInReach()) {
        driveIntoReach(sim, shift, piece.x, piece.z, PICK_PARK[sim.crane], { x: sim.truckX, z: sim.truckZ }, spec.noun);
      }
      rigUp(sim, shift);
    }
    assert.equal(sim.state as string, "lifting", `${shift.id}: boom should be live for piece ${index + 1}`);

    settle(sim, 1.2);
    pickLoad(sim, shift);
    const carried = readSnapshot(sim, shift.id, 0);
    assert.equal(carried.attached, true);
    assert.equal(carried.hook.label, "Release load");
    assert.equal(carried.steps[1]?.label, "Load on the hook");
    assert.equal(carried.taskNo, index + 1);

    const spot = sim.setSpot();
    const needsDrive = fromSlew(sim, spot.x, spot.z) > sim.workReach();
    if (needsDrive) {
      stowForDrive(sim, shift);
      const haulSnap = readSnapshot(sim, shift.id, 0);
      assert.ok(
        haulSnap.steps[0]?.label.startsWith("Drive to the "),
        `${shift.id}: checklist should ask to drive to the ${spot.short} (got ${haulSnap.steps[0]?.label})`,
      );
      driveIntoReach(sim, shift, spot.x, spot.z, SET_PARK[sim.crane], { x: piece.homeX, z: piece.homeZ }, spot.short);
      rigUp(sim, shift);
      assert.equal(sim.state as string, "lifting", `${shift.id}: should set up at the ${spot.short} (${sim.message})`);
      settle(sim, 0.4);
    }

    setLoad(sim, shift, index);
  }

  assert.equal(sim.phase, "done");
  const report = sim.lastSet!;
  assert.ok(["S", "A", "B", "C"].includes(report.grade));
  assert.ok(report.off < sim.setTolerance || report.off <= report.tolerance);
  assert.ok(report.impact >= 0 && Number.isFinite(report.impact));
  const doneSnap = readSnapshot(sim, shift.id, 0);
  assert.equal(doneSnap.phase, "done");
  assert.equal(doneSnap.taskCount, total);
  assert.equal(doneSnap.taskNo, total);
  assert.ok(spec.label.length > 0);
  assert.equal(sim.pieces[0] && sim.placed.length, total);
}

const ELEVATED: TargetStyle[] = ["roofCurb", "roofFrame", "containerStack", "trailer", "bladeCradle", "lowboyBed"];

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

  it("keeps the ring as the warm-up and gives every other shift a real target", () => {
    const first = SHIFTS[0]!;
    assert.equal(first.stage.tasks.length, 1);
    assert.equal(first.stage.tasks[0]?.target, "ring");
    for (const shift of SHIFTS.slice(1)) {
      assert.ok(shift.stage.tasks.length >= 1, `${shift.id}: should have tasks`);
      for (const task of shift.stage.tasks) {
        assert.notEqual(task.target, "ring", `${shift.id}: real jobs should not use a plain ring`);
        assert.equal(task.kind, shiftLoadKind(shift), `${shift.id}: task load should match the shift`);
      }
    }
    // At least one multi-piece job, one roof job, and one trailer load.
    assert.ok(SHIFTS.some((shift) => shift.stage.tasks.length >= 3), "should have a multi-piece job");
    const targets = new Set(SHIFTS.flatMap((shift) => shift.stage.tasks.map((task) => task.target)));
    for (const style of ["solar", "pipeRack", "roofCurb", "roofFrame", "containerStack", "trailer", "bladeCradle", "lowboyBed"] as TargetStyle[]) {
      assert.ok(targets.has(style), `should use the ${style} target`);
    }
    for (const shift of SHIFTS) {
      for (const task of shift.stage.tasks) {
        if (ELEVATED.includes(task.target)) assert.ok(task.to.y > 0.3, `${shift.id}: ${task.target} should be raised`);
        else assert.equal(task.to.y, task.target === "ring" ? 0 : task.to.y);
      }
    }
  });

  it("starts shifts 2..8 out of reach so the crane drives to the first load", () => {
    const starts = new Set(SHIFTS.map((shift) => `${shift.stage.x},${shift.stage.z}`));
    assert.equal(starts.size, SHIFTS.length, "start spots should all differ");

    const warm = prepareShift(SHIFTS[0]!);
    const warmPick = SHIFTS[0]!.stage.tasks[0]!.from;
    assert.ok(fromSlew(warm, warmPick.x, warmPick.z) <= warm.workReach());

    for (const shift of SHIFTS.slice(1, 8)) {
      const sim = prepareShift(shift);
      const pick = shift.stage.tasks[0]!.from;
      const span = fromSlew(sim, pick.x, pick.z);
      assert.ok(span > sim.workReach(), `${shift.id}: should start out of reach of the load (${span.toFixed(1)} m vs ${sim.workReach()} m)`);
    }
  });
});

for (const shift of SHIFTS) {
  it(`completes shift ${String(shift.no).padStart(2, "0")}: ${shift.title} (${shift.crane}, ${shift.stage.tasks.length} load${shift.stage.tasks.length === 1 ? "" : "s"})`, () => {
    playShift(shift);
  });
}
