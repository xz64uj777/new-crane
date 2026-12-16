import type { ShiftDef } from "../game/shifts.ts";
import type { Snapshot } from "../game/snapshot.ts";

export function MobileHud({ shift, snapshot }: { shift: ShiftDef; snapshot: Snapshot }) {
  return (
    <div className="mobile-hud" aria-label="Shift status">
      <div className="mobile-shift">
        <span>
          SHIFT {String(shift.no).padStart(2, "0")} · {shift.siteLabel}
        </span>
        <strong>{shift.title}</strong>
      </div>
      <div className="mobile-meters">
        <span className="mobile-meter" data-level={snapshot.swayLevel}>
          SWAY {snapshot.sway.toFixed(1)}°
        </span>
        <span className="mobile-meter" data-level={snapshot.loadLevel}>
          LOAD {snapshot.loadPercent}%
        </span>
      </div>
    </div>
  );
}
