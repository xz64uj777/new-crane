import { useEffect, useRef } from "react";
import { Anchor, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, Move, RotateCw } from "lucide-react";
import { setTouchAxes, setTouchExtend, setTouchHoist } from "../game/input.ts";

const hoistHeld = { up: false, down: false };
const reachHeld = { out: false, inn: false };
const slewHeld = { left: false, right: false };
const boomHeld = { up: false, down: false };

function syncHoist() {
  setTouchHoist((hoistHeld.up ? 1 : 0) + (hoistHeld.down ? -1 : 0));
}

function syncReach() {
  setTouchExtend((reachHeld.out ? 1 : 0) + (reachHeld.inn ? -1 : 0));
}

function syncSlewBoom() {
  const steer = (slewHeld.left ? 1 : 0) + (slewHeld.right ? -1 : 0);
  const trolley = (boomHeld.up ? 1 : 0) + (boomHeld.down ? -1 : 0);
  setTouchAxes(steer, trolley);
}

function releaseAllTouch() {
  hoistHeld.up = false;
  hoistHeld.down = false;
  reachHeld.out = false;
  reachHeld.inn = false;
  slewHeld.left = false;
  slewHeld.right = false;
  boomHeld.up = false;
  boomHeld.down = false;
  setTouchAxes(0, 0);
  setTouchHoist(0);
  setTouchExtend(0);
}

function Joystick() {
  const baseRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);

  const place = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    const thumb = thumbRef.current;
    if (!base || !thumb) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = rect.width * 0.33;
    const mag = Math.hypot(dx, dy);
    if (mag > max && mag > 0) {
      dx = (dx / mag) * max;
      dy = (dy / mag) * max;
    }
    thumb.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const nx = dx / max;
    const ny = dy / max;
    const m = Math.hypot(nx, ny);
    const deadzone = 0.22;
    if (m < deadzone) {
      setTouchAxes(0, 0);
      return;
    }
    const eased = ((m - deadzone) / (1 - deadzone)) ** 2;
    setTouchAxes((-nx / m) * eased, (-ny / m) * eased);
  };

  const end = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    pointerRef.current = null;
    const thumb = thumbRef.current;
    if (thumb) thumb.style.transform = "translate(-50%, -50%)";
    setTouchAxes(0, 0);
  };

  return (
    <div
      ref={baseRef}
      className="touch-joystick"
      role="group"
      aria-label="Drive control. Drag up or down to drive. Drag left or right to steer."
      onPointerDown={(event) => {
        event.preventDefault();
        pointerRef.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        place(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (pointerRef.current !== event.pointerId) return;
        place(event.clientX, event.clientY);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="touch-axis touch-axis--h" aria-hidden="true" />
      <span className="touch-axis touch-axis--v" aria-hidden="true" />
      <div ref={thumbRef} className="touch-joystick-thumb">
        <Move size={19} strokeWidth={2.2} aria-hidden="true" />
      </div>
      <span className="touch-joystick-caption" aria-hidden="true">
        DRIVE · STEER
      </span>
    </div>
  );
}

function HoldButton({
  label,
  icon,
  onDown,
  onUp,
}: {
  label: string;
  icon: React.ReactNode;
  onDown: () => void;
  onUp: () => void;
}) {
  return (
    <button
      type="button"
      className="boom-btn"
      aria-label={label}
      title={label}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        onDown();
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onContextMenu={(event) => event.preventDefault()}
    >
      {icon}
    </button>
  );
}

/** Left pad once the boom is live: slew left/right and boom up/down. */
function SlewBoomPad() {
  return (
    <div className="boom-pad boom-pad--slew" role="group" aria-label="Slew and boom control">
      <span />
      <HoldButton
        label="Raise boom"
        icon={<ArrowUp size={21} strokeWidth={2.4} aria-hidden="true" />}
        onDown={() => {
          boomHeld.up = true;
          syncSlewBoom();
        }}
        onUp={() => {
          boomHeld.up = false;
          syncSlewBoom();
        }}
      />
      <span />
      <HoldButton
        label="Slew left"
        icon={<ArrowLeft size={21} strokeWidth={2.4} aria-hidden="true" />}
        onDown={() => {
          slewHeld.left = true;
          syncSlewBoom();
        }}
        onUp={() => {
          slewHeld.left = false;
          syncSlewBoom();
        }}
      />
      <span className="boom-center" aria-hidden="true">
        <RotateCw size={17} strokeWidth={2.2} />
      </span>
      <HoldButton
        label="Slew right"
        icon={<ArrowRight size={21} strokeWidth={2.4} aria-hidden="true" />}
        onDown={() => {
          slewHeld.right = true;
          syncSlewBoom();
        }}
        onUp={() => {
          slewHeld.right = false;
          syncSlewBoom();
        }}
      />
      <span />
      <HoldButton
        label="Lower boom"
        icon={<ArrowDown size={21} strokeWidth={2.4} aria-hidden="true" />}
        onDown={() => {
          boomHeld.down = true;
          syncSlewBoom();
        }}
        onUp={() => {
          boomHeld.down = false;
          syncSlewBoom();
        }}
      />
      <span />
    </div>
  );
}

/** Right pad once the boom is live: hoist up/down and boom out/in. */
function BoomPad() {
  return (
    <div className="boom-pad" role="group" aria-label="Hoist and reach control">
      <span />
      <HoldButton
        label="Raise hook"
        icon={<ArrowUp size={21} strokeWidth={2.4} aria-hidden="true" />}
        onDown={() => {
          hoistHeld.up = true;
          syncHoist();
        }}
        onUp={() => {
          hoistHeld.up = false;
          syncHoist();
        }}
      />
      <span />
      <HoldButton
        label="Boom in"
        icon={<ChevronLeft size={24} strokeWidth={2.3} aria-hidden="true" />}
        onDown={() => {
          reachHeld.inn = true;
          syncReach();
        }}
        onUp={() => {
          reachHeld.inn = false;
          syncReach();
        }}
      />
      <span className="boom-center" aria-hidden="true">
        <Anchor size={17} strokeWidth={2.2} />
      </span>
      <HoldButton
        label="Boom out"
        icon={<ChevronRight size={24} strokeWidth={2.3} aria-hidden="true" />}
        onDown={() => {
          reachHeld.out = true;
          syncReach();
        }}
        onUp={() => {
          reachHeld.out = false;
          syncReach();
        }}
      />
      <span />
      <HoldButton
        label="Lower hook"
        icon={<ArrowDown size={21} strokeWidth={2.4} aria-hidden="true" />}
        onDown={() => {
          hoistHeld.down = true;
          syncHoist();
        }}
        onUp={() => {
          hoistHeld.down = false;
          syncHoist();
        }}
      />
      <span />
    </div>
  );
}

export function TouchControls({ visible, boomLive }: { visible: boolean; boomLive: boolean }) {
  // Release every held control when the pads hide or the controls switch
  // between drive and boom.
  useEffect(() => {
    if (!visible) releaseAllTouch();
    return () => releaseAllTouch();
  }, [visible, boomLive]);

  if (!visible) return null;
  return (
    <div className="touch-controls" data-boom-live={boomLive}>
      {boomLive ? (
        <>
          <SlewBoomPad />
          <BoomPad />
        </>
      ) : (
        <Joystick />
      )}
    </div>
  );
}
