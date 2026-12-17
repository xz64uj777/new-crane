import { X } from "lucide-react";
import type { Grade } from "../game/grade.ts";
import { SHIFTS, TOTAL_SHIFTS, shiftCrane, shiftSpec, type ShiftDef } from "../game/shifts.ts";

type ShiftBoardProps = {
  open: boolean;
  currentId: string;
  best: Record<string, Grade>;
  onPick: (shift: ShiftDef) => void;
  onClose: () => void;
};

export function ShiftBoard({ open, currentId, best, onPick, onClose }: ShiftBoardProps) {
  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="sheet board-sheet" role="dialog" aria-modal="true" aria-labelledby="board-title">
        <header className="sheet-head">
          <div>
            <span className="eyebrow">SHIFT BOARD</span>
            <h2 id="board-title">Pick a job</h2>
            <p>
              {TOTAL_SHIFTS} shifts. One game, six cranes. Every shift is open. Shift 1 is the ring warm-up. The rest are real jobs: build a solar farm, lay a pipe rack, lift an AC unit to the roof, stack a container, load a trailer, set a wind blade, and load the lowboy.
            </p>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close shift board">
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        <div className="board-grid">
          {SHIFTS.map((shift) => {
            const spec = shiftSpec(shift);
            const crane = shiftCrane(shift);
            const grade = best[shift.id];
            const current = shift.id === currentId;
            return (
              <button
                key={shift.id}
                type="button"
                className="shift-card"
                data-current={current}
                onClick={() => onPick(shift)}
              >
                <span className="shift-card-top">
                  <span className="shift-card-no">{String(shift.no).padStart(2, "0")}</span>
                  <span className="shift-card-rank">{shift.rank}</span>
                  <span className="diff-bars" aria-label={`Difficulty ${shift.difficulty} of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i key={n} data-on={n <= shift.difficulty} />
                    ))}
                  </span>
                  {current ? <span className="on-deck">ON DECK</span> : null}
                </span>
                <strong className="shift-card-title">{shift.title}</strong>
                <span className="shift-card-site">
                  {shift.client} · {shift.siteLabel}
                </span>
                <span className="shift-card-brief">{shift.brief}</span>
                <span className="shift-card-foot">
                  <span>
                    {spec.label} · {spec.weight.toFixed(1)} t
                  </span>
                  <span>{crane.label} crane</span>
                  {shift.stage.tasks.length > 1 ? <span>{shift.stage.tasks.length} loads</span> : null}
                  {grade ? (
                    <span className="best-chip">BEST {grade}</span>
                  ) : (
                    <span className="best-chip best-chip--none">NO SET YET</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
