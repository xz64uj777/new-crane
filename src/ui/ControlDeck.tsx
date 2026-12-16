import { Anchor, ArrowDown, ArrowUp, Play, RotateCcw, Truck } from "lucide-react";
import { shiftCrane, shiftSpec, type ShiftDef } from "../game/shifts.ts";
import type { DeployIcon, Snapshot } from "../game/snapshot.ts";

type ControlDeckProps = {
  shift: ShiftDef;
  snapshot: Snapshot;
  playing: boolean;
  onStart: () => void;
  onDeploy: () => void;
  onHook: () => void;
};

function DeployGlyph({ icon }: { icon: DeployIcon }) {
  if (icon === "up") return <ArrowUp size={22} strokeWidth={2.4} aria-hidden="true" />;
  if (icon === "recover") return <RotateCcw size={21} strokeWidth={2.4} aria-hidden="true" />;
  if (icon === "unload") return <Truck size={22} strokeWidth={2.2} aria-hidden="true" />;
  return <ArrowDown size={22} strokeWidth={2.4} aria-hidden="true" />;
}

export function ControlDeck({ shift, snapshot, playing, onStart, onDeploy, onHook }: ControlDeckProps) {
  const spec = shiftSpec(shift);
  const crane = shiftCrane(shift);

  return (
    <section className="control-deck" data-playing={playing} aria-label="Controls">
      {!playing ? (
        <div className="deck-ready">
          <div className="deck-ready-copy">
            <span className="eyebrow">READY TO WORK</span>
            <strong>{shift.title}</strong>
            <span className="deck-ready-sub">
              {shift.rank} · {spec.label} · {crane.label} crane
            </span>
          </div>
          <p className="deck-keys-hint" aria-hidden="true">
            A/D slew · W/S boom · Q/R hoist · Z/C reach
          </p>
          <button type="button" className="start-btn" onClick={onStart}>
            <Play size={18} fill="currentColor" aria-hidden="true" />
            Start shift
          </button>
        </div>
      ) : (
        <div className="deck-live">
          <button
            type="button"
            className="deck-action deck-action--deploy"
            data-tone={snapshot.deploy.tone}
            disabled={snapshot.deploy.disabled}
            onClick={onDeploy}
            title={snapshot.deploy.hint}
            aria-label={`${snapshot.deploy.label}. ${snapshot.deploy.hint}`}
          >
            <span className="deck-btn-icon">
              <DeployGlyph icon={snapshot.deploy.icon} />
            </span>
            <span className="deck-btn-copy">
              <small>{snapshot.deploy.group}</small>
              <strong>{snapshot.deploy.label}</strong>
            </span>
            <kbd>Enter</kbd>
          </button>

          <div className="deck-cue" data-tone={snapshot.cueTone}>
            <span className="eyebrow">{snapshot.cueEyebrow}</span>
            <strong className="cue-title">{snapshot.cueTitle}</strong>
            <span className="cue-detail">{snapshot.cueDetail}</span>
          </div>

          <button
            type="button"
            className="deck-action deck-action--hook"
            data-tone={snapshot.hook.tone}
            data-ready={snapshot.hook.ready}
            disabled={snapshot.hook.disabled}
            onClick={onHook}
            title={snapshot.hook.hint}
            aria-label={`${snapshot.hook.label}. ${snapshot.hook.hint}`}
          >
            <span className="deck-btn-icon">
              <Anchor size={22} strokeWidth={2.3} aria-hidden="true" />
            </span>
            <span className="deck-btn-copy">
              <small>HOOK</small>
              <strong>{snapshot.hook.label}</strong>
            </span>
            <kbd>Space</kbd>
          </button>
        </div>
      )}
    </section>
  );
}
