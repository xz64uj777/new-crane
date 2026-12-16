import { useCallback, useEffect, useRef, useState } from "react";
import { CraneSim } from "./game/sim.ts";
import { createYard, type CamView, type Yard } from "./game/world.ts";
import {
  idleActions,
  installInput,
  readActions,
  setQaKeys,
  setTouchAxes,
  setTouchExtend,
  setTouchHoist,
} from "./game/input.ts";
import { limitAlarm } from "./game/alarm.ts";
import { rigAudio, setAudioVolume, unlockAudio } from "./game/rig-audio.ts";
import { readSnapshot, type Snapshot } from "./game/snapshot.ts";
import { nextShift, shiftById, type ShiftDef } from "./game/shifts.ts";
import { gradeRank, loadProgress, saveProgress, type Progress } from "./game/progress.ts";
import type { ResultState } from "./game/types.ts";
import { TopBar } from "./ui/TopBar";
import { JobTicket } from "./ui/JobTicket";
import { GaugePanel } from "./ui/GaugePanel";
import { MobileHud } from "./ui/MobileHud";
import { ControlDeck } from "./ui/ControlDeck";
import { TouchControls } from "./ui/TouchControls";
import { ShiftBoard } from "./ui/ShiftBoard";
import { HelpSheet } from "./ui/HelpSheet";
import { ResultCard } from "./ui/ResultCard";
import { BrandMark } from "./ui/BrandMark";
import { CAMERA_OPTIONS } from "./ui/cameras";

const STEP = 1 / 60;
const HUD_INTERVAL = 0.07;

type CameraWindow = Window & {
  __swingShift?: {
    sim: CraneSim;
    getSnapshot: () => Snapshot;
    setKeys: (codes: string[]) => void;
    loadShift: (id: string, autoStart?: boolean) => void;
    start: () => void;
  };
};

function clearDesktopKeys() {
  setQaKeys([]);
}

export function App() {
  const initialRef = useRef<{ progress: Progress; shift: ShiftDef } | null>(null);
  if (!initialRef.current) {
    const progress = loadProgress();
    initialRef.current = { progress, shift: shiftById(progress.lastShift) };
  }

  const [progress, setProgress] = useState<Progress>(initialRef.current.progress);
  const progressRef = useRef(progress);
  const [shiftId, setShiftId] = useState(initialRef.current.shift.id);
  const [playing, setPlaying] = useState(false);
  const [hud, setHud] = useState<Snapshot | null>(null);
  const [result, setResult] = useState<ResultState | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [glError, setGlError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [camera, setCamera] = useState<CamView>(initialRef.current.shift.camera);

  const shift = shiftById(shiftId);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<CraneSim | null>(null);
  const yardRef = useRef<Yard | null>(null);
  const shiftRef = useRef<ShiftDef>(shift);
  const playingRef = useRef(false);
  const elapsedRef = useRef(0);
  const resultRef = useRef(false);
  const boardOpenRef = useRef(false);
  const helpOpenRef = useRef(false);
  const contextLostRef = useRef(false);
  const camPointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDistance = useRef<number | null>(null);

  useEffect(() => {
    shiftRef.current = shift;
  }, [shift]);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    resultRef.current = result != null;
  }, [result]);

  useEffect(() => {
    boardOpenRef.current = boardOpen;
  }, [boardOpen]);

  useEffect(() => {
    helpOpenRef.current = helpOpen;
  }, [helpOpen]);

  useEffect(() => {
    setAudioVolume(progress.soundOn ? 1 : 0);
  }, [progress.soundOn]);

  const commitProgress = useCallback((next: Progress) => {
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
  }, []);

  /**
   * Put the simulator into a clean, unsaved starting state for a shift. The
   * physics engine is kept whole; only its per-run readings and pose are reset.
   */
  const prepareSim = useCallback((sim: CraneSim, next: ShiftDef) => {
    sim.mode = next.mode;
    sim.pace = next.pace;
    sim.night = next.night;
    sim.lightsOn = next.night;
    sim.boardPause = false;
    sim.lastSet = null;
    sim.peakSway = 0;
    sim.peakChart = 0;
    sim.debriefLeft = 0;
    sim.deliverFlash = 0;
    sim.breakFlash = 0;
    sim.impulse = 0;
    sim.toast = "";
    sim.toastLeft = 0;
    sim.careerBeat = null;
    sim.limitRatio = 0;
    sim.limitState = "ok";
    sim.limitHold = 0;
    sim.warn = false;
    sim.swayDeg = 0;
    sim.hookSpeed = 0;
    sim.tipSpeed = 0;
    sim.score = 0;
    sim.practiceJob(next.job, next.crane);
    // Start the ridge job with the carrier lined up on the blade.
    if (next.job === "wind") sim.heading = sim.yaw;
    if (next.startBack && !sim.hauling) {
      // Long fixed booms on lattice rigs need a little room to bring the
      // hook in over the stock pickup. Back the carrier up the same line.
      sim.truckX += Math.sin(sim.heading) * next.startBack;
      sim.truckZ += Math.cos(sim.heading) * next.startBack;
    }
    sim.mode = next.mode;
    sim.pace = next.pace;
    sim.night = next.night;
    sim.lightsOn = next.night;
    sim.boardPause = false;
  }, []);

  const loadShift = useCallback(
    (next: ShiftDef, autoStart: boolean) => {
      const sim = simRef.current;
      if (!sim) return;
      prepareSim(sim, next);
      clearDesktopKeys();
      releaseTouchInput();
      shiftRef.current = next;
      setShiftId(next.id);
      elapsedRef.current = 0;
      resultRef.current = false;
      setResult(null);
      playingRef.current = autoStart;
      setPlaying(autoStart);
      boardOpenRef.current = false;
      setBoardOpen(false);
      helpOpenRef.current = false;
      setHelpOpen(false);
      setCamera(next.camera);
      yardRef.current?.setView(next.camera);
      setHud(readSnapshot(sim, next.id, 0));
      if (progressRef.current.lastShift !== next.id) {
        commitProgress({ ...progressRef.current, lastShift: next.id });
      }
      if (autoStart) {
        unlockAudio();
        setAudioVolume(progressRef.current.soundOn ? 1 : 0);
      }
    },
    [prepareSim, commitProgress],
  );

  const startPlaying = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.phase === "done") return;
    unlockAudio();
    setAudioVolume(progressRef.current.soundOn ? 1 : 0);
    playingRef.current = true;
    setPlaying(true);
    setHud(readSnapshot(sim, shiftRef.current.id, elapsedRef.current));
  }, []);

  const handleDeploy = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.phase === "done" || sim.phase === "broke") return;
    if (sim.flipped) sim.recover();
    else sim.requestDeploy();
    setHud(readSnapshot(sim, shiftRef.current.id, elapsedRef.current));
  }, []);

  const handleHook = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.phase === "done" || sim.phase === "broke") return;
    if (sim.attached) sim.requestRelease();
    else sim.requestHook();
    setHud(readSnapshot(sim, shiftRef.current.id, elapsedRef.current));
  }, []);

  const setCameraView = useCallback((view: CamView) => {
    yardRef.current?.setView(view);
    setCamera(view);
  }, []);

  const cycleCamera = useCallback(() => {
    setCamera((current) => {
      const index = CAMERA_OPTIONS.findIndex((option) => option.id === current);
      const next = CAMERA_OPTIONS[(index + 1) % CAMERA_OPTIONS.length]!.id;
      yardRef.current?.setView(next);
      return next;
    });
  }, []);

  const openBoard = useCallback(() => {
    releaseTouchInput();
    clearDesktopKeys();
    boardOpenRef.current = true;
    setBoardOpen(true);
  }, []);

  const closeBoard = useCallback(() => {
    boardOpenRef.current = false;
    setBoardOpen(false);
  }, []);

  const openHelp = useCallback(() => {
    releaseTouchInput();
    clearDesktopKeys();
    helpOpenRef.current = true;
    setHelpOpen(true);
  }, []);

  const closeHelp = useCallback(() => {
    helpOpenRef.current = false;
    setHelpOpen(false);
  }, []);

  const toggleSound = useCallback(() => {
    const next = !progressRef.current.soundOn;
    commitProgress({ ...progressRef.current, soundOn: next });
    if (next) {
      unlockAudio();
      setAudioVolume(1);
    } else {
      setAudioVolume(0);
    }
  }, [commitProgress]);

  const pickShift = (next: ShiftDef) => {
    loadShift(next, false);
  };

  const nextFromResult = () => {
    const next = nextShift(shiftRef.current.id);
    if (next) loadShift(next, true);
    else openBoard();
  };

  const replayShift = () => {
    loadShift(shiftById(shiftRef.current.id), true);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initial = shiftRef.current;
    const sim = new CraneSim();
    prepareSim(sim, initial);
    simRef.current = sim;

    let yard: Yard;
    try {
      yard = createYard(canvas, {
        onContextLost: () => {
          contextLostRef.current = true;
          setContextLost(true);
        },
        onContextRestored: () => {
          contextLostRef.current = false;
          setContextLost(false);
        },
      });
    } catch (error) {
      setGlError(
        error instanceof Error
          ? error.message
          : "The yard could not start. This game needs WebGL, which may be turned off in this browser.",
      );
      return;
    }

    yardRef.current = yard;
    yard.setView(initial.camera);
    const removeInput = installInput();
    setHud(readSnapshot(sim, initial.id, 0));

    let last = performance.now();
    let acc = 0;
    let hudAcc = 0;

    yard.renderer.setAnimationLoop((now) => {
      if (contextLostRef.current) {
        last = now;
        return;
      }

      const frameDt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const modalOpen = boardOpenRef.current || helpOpenRef.current;
      const active = playingRef.current && !resultRef.current && !modalOpen;

      if (active) {
        elapsedRef.current += frameDt;
        acc += frameDt;
        let steps = 0;
        while (acc >= STEP && steps < 4) {
          sim.step(STEP, readActions());
          acc -= STEP;
          steps += 1;
          if (sim.phase === "done" && sim.lastSet) break;
        }
        if (acc > STEP * 4) acc = 0;

        if (sim.phase === "done" && sim.lastSet && !resultRef.current) {
          resultRef.current = true;
          const shiftNow = shiftRef.current;
          const report = { ...sim.lastSet };
          const oldBest = progressRef.current.best[shiftNow.id];
          const newBest = !oldBest || gradeRank(report.grade) > gradeRank(oldBest);
          if (newBest) {
            commitProgress({
              ...progressRef.current,
              best: { ...progressRef.current.best, [shiftNow.id]: report.grade },
            });
          }
          setResult({
            shiftId: shiftNow.id,
            elapsed: elapsedRef.current,
            report,
            newBest,
          });
          setHud(readSnapshot(sim, shiftNow.id, elapsedRef.current));
        } else {
          const nowMs = performance.now();
          if (sim.state === "lifting" && sim.phase !== "broke" && sim.phase !== "done") {
            limitAlarm(sim.limitState, nowMs);
          }
          rigAudio(sim, nowMs);
        }
      } else {
        acc = 0;
      }

      yard.render(sim, frameDt || STEP);
      hudAcc += frameDt;
      if (hudAcc >= HUD_INTERVAL) {
        hudAcc = 0;
        setHud(readSnapshot(sim, shiftRef.current.id, elapsedRef.current));
      }
    });

    if (import.meta.env.DEV) {
      (window as CameraWindow).__swingShift = {
        sim,
        getSnapshot: () => readSnapshot(sim, shiftRef.current.id, elapsedRef.current),
        setKeys: (codes: string[]) => setQaKeys(codes),
        loadShift: (id: string, autoStart = false) => loadShift(shiftById(id), autoStart),
        start: () => startPlaying(),
      };
    }

    return () => {
      yard.renderer.setAnimationLoop(null);
      yard.dispose();
      yardRef.current = null;
      simRef.current = null;
      removeInput();
      clearDesktopKeys();
      releaseTouchInput();
      if (import.meta.env.DEV) delete (window as CameraWindow).__swingShift;
    };
  }, [commitProgress, prepareSim, loadShift, startPlaying]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        if (boardOpenRef.current) closeBoard();
        if (helpOpenRef.current) closeHelp();
        return;
      }
      if (!playingRef.current || resultRef.current || boardOpenRef.current || helpOpenRef.current) return;
      if (event.repeat) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
      if (event.code === "Space") {
        event.preventDefault();
        handleHook();
      } else if (event.code === "Enter") {
        event.preventDefault();
        handleDeploy();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeBoard, closeHelp, handleDeploy, handleHook]);

  const onCamDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    camPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (camPointers.current.size === 2) {
      const points = [...camPointers.current.values()];
      pinchDistance.current = Math.hypot(points[1]!.x - points[0]!.x, points[1]!.y - points[0]!.y);
    }
  };

  const onCamMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const previous = camPointers.current.get(event.pointerId);
    if (!previous) return;
    const next = { x: event.clientX, y: event.clientY };
    camPointers.current.set(event.pointerId, next);
    if (camPointers.current.size >= 2) {
      const points = [...camPointers.current.values()];
      const distance = Math.hypot(points[1]!.x - points[0]!.x, points[1]!.y - points[0]!.y);
      const before = pinchDistance.current;
      if (before && distance > 0) yardRef.current?.zoomBy(distance / before);
      pinchDistance.current = distance;
      return;
    }
    yardRef.current?.nudge(next.x - previous.x, next.y - previous.y);
  };

  const onCamEnd = (event: React.PointerEvent<HTMLCanvasElement>) => {
    camPointers.current.delete(event.pointerId);
    if (camPointers.current.size < 2) pinchDistance.current = null;
  };

  const liveResultShift = result ? shiftById(result.shiftId) : null;

  return (
    <main className="game" onContextMenu={(event) => event.preventDefault()}>
      <canvas
        ref={canvasRef}
        className="game-canvas"
        tabIndex={-1}
        aria-label="3D crane yard"
        onPointerDown={onCamDown}
        onPointerMove={onCamMove}
        onPointerUp={onCamEnd}
        onPointerCancel={onCamEnd}
        onDoubleClick={() => setCameraView(shiftRef.current.camera)}
        onWheel={(event) => yardRef.current?.zoomBy(event.deltaY < 0 ? 1.08 : 0.92)}
      />
      <div className="scene-shade" aria-hidden="true" />

      <TopBar
        shift={shift}
        soundOn={progress.soundOn}
        camera={camera}
        onOpenBoard={openBoard}
        onOpenHelp={openHelp}
        onToggleSound={toggleSound}
        onCycleCamera={cycleCamera}
      />

      {hud ? (
        <>
          <JobTicket shift={shift} snapshot={hud} best={progress.best[shift.id]} />
          <GaugePanel snapshot={hud} camera={camera} onCamera={setCameraView} />
          <MobileHud shift={shift} snapshot={hud} />
          <ControlDeck
            shift={shift}
            snapshot={hud}
            playing={playing}
            onStart={startPlaying}
            onDeploy={handleDeploy}
            onHook={handleHook}
          />
          <TouchControls visible={playing && !result && !boardOpen && !helpOpen && !contextLost} />
        </>
      ) : null}

      {!hud && !glError && !contextLost ? (
        <div className="boot-veil" role="status">
          <BrandMark />
          <span>Warming up the yard…</span>
        </div>
      ) : null}

      {glError ? (
        <div className="modal-backdrop">
          <section className="result-card fatal-card" role="alertdialog" aria-modal="true" aria-label="Graphics error">
            <span className="eyebrow">YARD OFFLINE</span>
            <h2>Graphics could not start</h2>
            <p>{glError}</p>
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              Reload the yard
            </button>
          </section>
        </div>
      ) : null}

      {contextLost ? (
        <div className="modal-backdrop">
          <section className="result-card fatal-card" role="alertdialog" aria-modal="true" aria-label="Graphics paused">
            <span className="eyebrow">YARD PAUSED</span>
            <h2>Graphics were lost</h2>
            <p>
              The browser dropped the graphics context. The shift pauses and picks up again when the graphics
              return. If it stays blank, reload the yard.
            </p>
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              Reload the yard
            </button>
          </section>
        </div>
      ) : null}

      {result && liveResultShift ? (
        <ResultCard
          shift={liveResultShift}
          result={result}
          hasNext={nextShift(result.shiftId) != null}
          onNext={nextFromResult}
          onReplay={replayShift}
          onBoard={openBoard}
        />
      ) : null}

      <ShiftBoard
        open={boardOpen}
        currentId={shift.id}
        best={progress.best}
        onPick={pickShift}
        onClose={closeBoard}
      />
      <HelpSheet open={helpOpen} onClose={closeHelp} />
    </main>
  );
}

function releaseTouchInput() {
  setTouchAxes(0, 0);
  setTouchHoist(0);
  setTouchExtend(0);
}
