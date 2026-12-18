import { X } from "lucide-react";

function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="help-key">{children}</kbd>;
}

export function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="sheet help-sheet" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <header className="sheet-head">
          <div>
            <span className="eyebrow">FIELD GUIDE</span>
            <h2 id="help-title">How to run a shift</h2>
            <p>Steady hands. Heavy loads. The amber marker shows where each load must land.</p>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close how to play">
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        <ol className="help-steps">
          <li>
            <span className="help-step-no">1</span>
            <div>
              <strong>Park and set the pads</strong>
              <p>
                Drive with <Key>W</Key> <Key>S</Key> and steer with <Key>A</Key> <Key>D</Key>. Stop, then press{" "}
                <strong>Deploy pads</strong>. The boom comes online when the outriggers are down.
              </p>
            </div>
          </li>
          <li>
            <span className="help-step-no">2</span>
            <div>
              <strong>Hook the marked load</strong>
              <p>
                Follow the amber marker, not the decoys. Slew, boom, and hoist until the live cue says{" "}
                <strong>Ready to hook</strong>, then press <strong>Hook load</strong>.
              </p>
            </div>
          </li>
          <li>
            <span className="help-step-no">3</span>
            <div>
              <strong>Set it on the target</strong>
              <p>
                Lower the load onto the rack, roof, trailer, stack, cradle, or ring. If the target is out of
                reach, hoist the load clear, press <strong>Stow pads</strong>, drive closer, and set up again. Press{" "}
                <strong>Release load</strong> only on the mark. Shifts with more than one piece send you back for
                the next load.
              </p>
            </div>
          </li>
        </ol>

        <div className="help-controls">
          <div>
            <span className="help-controls-title">CRANE</span>
            <dl>
              <div>
                <dt>
                  <Key>A</Key> <Key>D</Key>
                </dt>
                <dd>Slew left / right</dd>
              </div>
              <div>
                <dt>
                  <Key>W</Key> <Key>S</Key>
                </dt>
                <dd>Boom up / down</dd>
              </div>
              <div>
                <dt>
                  <Key>Z</Key> <Key>C</Key>
                </dt>
                <dd>Boom out / in</dd>
              </div>
              <div>
                <dt>
                  <Key>Q</Key> <Key>R</Key>
                </dt>
                <dd>Hoist up</dd>
              </div>
              <div>
                <dt>
                  <Key>E</Key> <Key>F</Key>
                </dt>
                <dd>Hoist down</dd>
              </div>
            </dl>
          </div>
          <div>
            <span className="help-controls-title">ACTIONS</span>
            <dl>
              <div>
                <dt>
                  <Key>Enter</Key>
                </dt>
                <dd>Deploy / stow pads</dd>
              </div>
              <div>
                <dt>
                  <Key>Space</Key>
                </dt>
                <dd>Hook / release load</dd>
              </div>
              <div>
                <dt>
                  <Key>Drag</Key>
                </dt>
                <dd>Look around the site</dd>
              </div>
              <div>
                <dt>
                  <Key>Scroll</Key>
                </dt>
                <dd>Zoom the camera</dd>
              </div>
            </dl>
          </div>
        </div>

        <p className="help-touch-note">
          On a phone: drag the left stick to drive and steer to the load. Press Deploy pads, then the on-screen
          controls switch to arrow pads: the left pad slews and booms, the right pad hoists and reaches. Tap the
          two deck buttons for the outriggers and hook.
        </p>

        <button type="button" className="btn-primary help-done" onClick={onClose}>
          Back to work
        </button>
      </section>
    </div>
  );
}
