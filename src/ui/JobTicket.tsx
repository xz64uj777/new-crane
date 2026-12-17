import { Check } from "lucide-react";
import type { Grade } from "../game/grade.ts";
import { TOTAL_SHIFTS, shiftCrane, shiftSpec, type ShiftDef } from "../game/shifts.ts";
import type { Snapshot } from "../game/snapshot.ts";

type JobTicketProps = {
  shift: ShiftDef;
  snapshot: Snapshot;
  best?: Grade;
};

export function JobTicket({ shift, snapshot, best }: JobTicketProps) {
  const spec = shiftSpec(shift);
  const crane = shiftCrane(shift);
  const reach = crane.base + crane.extend;

  return (
    <aside className="ticket-card" aria-label="Work order">
      <div className="ticket-top">
        <span className="ticket-kicker">WORK ORDER</span>
        <span className="ticket-top-right">
          {best ? <span className="ticket-best">BEST {best}</span> : null}
          <span className="ticket-no">
            {String(shift.no).padStart(2, "0")} / {String(TOTAL_SHIFTS).padStart(2, "0")}
          </span>
        </span>
      </div>

      <h1 className="ticket-title">{shift.title}</h1>
      <p className="ticket-client">
        {shift.client} <span aria-hidden="true">·</span> {shift.siteLabel}
      </p>

      <div className="ticket-rule" />

      <p className="ticket-brief">{shift.brief}</p>

      <ol className="ticket-steps" aria-label="Shift steps">
        {snapshot.steps.map((step, index) => (
          <li key={index} data-state={step.state}>
            <span className="step-mark" aria-hidden="true">
              {step.state === "done" ? <Check size={13} strokeWidth={3} /> : index + 1}
            </span>
            <span className="step-label">{step.label}</span>
          </li>
        ))}
      </ol>

      <div className="ticket-rule" />

      <div className="ticket-meta">
        <div>
          <span className="meta-label">
            LOAD{snapshot.taskCount > 1 ? ` · ${snapshot.taskNo} OF ${snapshot.taskCount}` : ""}
          </span>
          <strong>
            {spec.label} · {spec.weight.toFixed(1)} t
          </strong>
        </div>
        <div>
          <span className="meta-label">RIG</span>
          <strong>
            {crane.label} · {reach.toFixed(0)} m
          </strong>
        </div>
      </div>
    </aside>
  );
}
