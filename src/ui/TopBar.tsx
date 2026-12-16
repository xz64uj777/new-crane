import { Camera, CircleHelp, LayoutGrid, Volume2, VolumeX } from "lucide-react";
import type { CamView } from "../game/world.ts";
import { TOTAL_SHIFTS, type ShiftDef } from "../game/shifts.ts";
import { BrandMark } from "./BrandMark";
import { cameraLabel } from "./cameras";

type TopBarProps = {
  shift: ShiftDef;
  soundOn: boolean;
  camera: CamView;
  onOpenBoard: () => void;
  onOpenHelp: () => void;
  onToggleSound: () => void;
  onCycleCamera: () => void;
};

export function TopBar({
  shift,
  soundOn,
  camera,
  onOpenBoard,
  onOpenHelp,
  onToggleSound,
  onCycleCamera,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <BrandMark />
        <div className="brand-copy">
          <span className="brand-name">SWING SHIFT</span>
          <span className="brand-sub">CRANE CO.</span>
        </div>
      </div>

      <div className="shift-pill" aria-label={`Shift ${shift.no} of ${TOTAL_SHIFTS}: ${shift.title}`}>
        <span className="shift-pill-no">
          SHIFT {String(shift.no).padStart(2, "0")} / {String(TOTAL_SHIFTS).padStart(2, "0")}
        </span>
        <span className="shift-pill-dot" aria-hidden="true" />
        <strong>{shift.title}</strong>
        <span className="shift-pill-site">{shift.siteLabel}</span>
      </div>

      <nav className="top-actions" aria-label="Game menu">
        <button
          type="button"
          className="top-btn top-btn--camera"
          onClick={onCycleCamera}
          title={`Camera: ${cameraLabel(camera)}`}
          aria-label={`Change camera view, now ${cameraLabel(camera)}`}
        >
          <Camera size={18} aria-hidden="true" />
          <span className="top-btn-label">{cameraLabel(camera)}</span>
        </button>
        <button type="button" className="top-btn" onClick={onOpenBoard}>
          <LayoutGrid size={17} aria-hidden="true" />
          <span className="top-btn-label">Shifts</span>
        </button>
        <button
          type="button"
          className="top-btn top-btn--icon"
          onClick={onOpenHelp}
          aria-label="How to play"
          title="How to play"
        >
          <CircleHelp size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="top-btn top-btn--icon"
          onClick={onToggleSound}
          aria-label={soundOn ? "Mute sound" : "Turn sound on"}
          title={soundOn ? "Mute sound" : "Turn sound on"}
          aria-pressed={soundOn}
        >
          {soundOn ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
        </button>
      </nav>
    </header>
  );
}
