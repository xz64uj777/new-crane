import { ChevronRight, RotateCcw, Sparkles } from "lucide-react";
import type { Grade } from "../game/grade.ts";
import { formatTime, type ShiftDef } from "../game/shifts.ts";
import type { ResultState } from "../game/types.ts";

type ResultCardProps = {
  shift: ShiftDef;
  result: ResultState;
  hasNext: boolean;
  onNext: () => void;
  onReplay: () => void;
  onBoard: () => void;
};

const GRADE_LINE: Record<Grade, string> = {
  S: "Textbook. Not a ripple on the hook.",
  A: "Clean set. Smooth hands.",
  B: "Solid work. The load is in the ring.",
  C: "It is in the ring. The next one will be cleaner.",
};

export function ResultCard({ shift, result, hasNext, onNext, onReplay, onBoard }: ResultCardProps) {
  const report = result.report;
  const grade = report.grade;
  return (
    <div className="modal-backdrop modal-backdrop--result">
      <section className="result-card" role="dialog" aria-modal="true" aria-labelledby="result-title">
        <div className="result-head">
          <div className="result-head-copy">
            <span className="eyebrow">
              SHIFT {String(shift.no).padStart(2, "0")} COMPLETE · {formatTime(result.elapsed)}
            </span>
            <h2 id="result-title">{shift.title}</h2>
            <p className="result-line">{GRADE_LINE[grade]}</p>
            {result.newBest ? (
              <span className="new-best">
                <Sparkles size={14} aria-hidden="true" />
                New best for this shift
              </span>
            ) : null}
          </div>
          <div className="grade-stamp" data-grade={grade} aria-label={`Grade ${grade}`}>
            <span>GRADE</span>
            <strong>{grade}</strong>
          </div>
        </div>

        <div className="result-metrics">
          <div className="metric">
            <span>RING ACCURACY</span>
            <strong>{report.off.toFixed(2)} m</strong>
            <small>limit {report.tolerance.toFixed(1)} m</small>
          </div>
          <div className="metric">
            <span>TOUCHDOWN</span>
            <strong>{report.impact.toFixed(2)} m/s</strong>
            <small>lower is softer</small>
          </div>
          <div className="metric">
            <span>PEAK SWAY</span>
            <strong>{report.sway.toFixed(1)}°</strong>
            <small>whole carry</small>
          </div>
          <div className="metric">
            <span>LOAD CHART</span>
            <strong>{Math.round(report.chart * 100)}%</strong>
            <small>peak demand</small>
          </div>
        </div>

        <div className="result-actions">
          <button type="button" className="btn-primary" onClick={onNext}>
            {hasNext ? "Next shift" : "Shift board"}
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          <button type="button" className="btn-secondary" onClick={onReplay}>
            <RotateCcw size={16} aria-hidden="true" />
            Replay
          </button>
          {hasNext ? (
            <button type="button" className="btn-ghost" onClick={onBoard}>
              Shift board
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
