import { ArrowUp, Wind } from "lucide-react";
import type { Snapshot } from "../game/snapshot.ts";
import type { CamView } from "../game/world.ts";
import { CAMERA_OPTIONS } from "./cameras";

type GaugePanelProps = {
  snapshot: Snapshot;
  camera: CamView;
  onCamera: (view: CamView) => void;
};

export function GaugePanel({ snapshot: s, camera, onCamera }: GaugePanelProps) {
  const wind = s.wind;
  return (
    <aside className="gauge-card" aria-label="Live crane gauges">
      <div className="gauge-head">
        <span>LIVE RIG</span>
        <span className="live-chip">
          <span className="live-dot" aria-hidden="true" />
          LIVE
        </span>
      </div>

      <div className="sway-gauge" data-level={s.swayLevel}>
        <svg viewBox="0 0 150 82" role="img" aria-label={`Hook sway ${s.sway.toFixed(1)} degrees`}>
          <path className="gauge-track" d="M 22 72 A 53 53 0 0 1 128 72" pathLength={100} />
          <path
            className="gauge-fill"
            d="M 22 72 A 53 53 0 0 1 128 72"
            pathLength={100}
            strokeDasharray={`${s.swayPercent} 100`}
          />
        </svg>
        <div className="sway-readout">
          <strong>{s.sway.toFixed(1)}°</strong>
          <span>HOOK SWAY</span>
        </div>
      </div>

      <div className="load-readout">
        <div className="gauge-row">
          <span>LOAD CHART</span>
          <strong data-level={s.loadLevel}>{s.loadPercent}%</strong>
        </div>
        <div className="meter" data-level={s.loadLevel} role="presentation">
          <span style={{ width: `${Math.min(100, Math.max(0, s.loadPercent))}%` }} />
        </div>
        <div className="gauge-row gauge-row--sub">
          <span>{s.demand.toFixed(1)} t on hook</span>
          <span>{s.capacity.toFixed(1)} t capacity</span>
        </div>
      </div>

      <div className="mini-grid">
        <div>
          <span>RADIUS</span>
          <strong>{s.radius.toFixed(1)} m</strong>
        </div>
        <div>
          <span>HOOK SPEED</span>
          <strong>{s.hookSpeed.toFixed(1)} m/s</strong>
        </div>
        {wind ? (
          <div className="wind-cell">
            <span>WIND</span>
            <strong>
              <Wind size={13} aria-hidden="true" />
              {wind.label}
            </strong>
          </div>
        ) : (
          <div>
            <span>PHYSICS</span>
            <strong>{s.mode === "hard" ? "Raw" : "Assisted"}</strong>
          </div>
        )}
      </div>

      {wind ? (
        <div className="wind-row">
          <span
            className="wind-arrow"
            style={{ transform: `rotate(${wind.bearing.toFixed(0)}deg)` }}
            aria-hidden="true"
          >
            <ArrowUp size={15} strokeWidth={2.6} />
          </span>
          <span>Gusts push the blade. Let the hook settle.</span>
        </div>
      ) : null}

      <div className="camera-row">
        <span className="camera-label">CAMERA</span>
        <div className="camera-buttons" role="group" aria-label="Camera view">
          {CAMERA_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="camera-btn"
              aria-pressed={camera === option.id}
              data-active={camera === option.id}
              onClick={() => onCamera(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
