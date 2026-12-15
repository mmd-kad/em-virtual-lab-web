/**
 * Bottom-sheet chrome (B1a): the drag handle and the peek row that carries the
 * incidence slider, the TE/TM switch and Play. It sits inside the one controls
 * panel, which CSS turns into the sheet below 600px and hides the chrome above it.
 * Presentational only — App owns the snap state so the panel's data-snap and the
 * `inert` flag can never disagree with what is on screen.
 */
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { params, playing, setPol, setTheta, theta, togglePlay } from '../state/store';
import { Slider } from './widgets';
import { IconPause, IconPlay } from './icons';
import { Rich } from './Rich';

export type Snap = 'peek' | 'half' | 'full';
export const SNAP_ORDER: Snap[] = ['peek', 'half', 'full'];

export function SheetChrome(props: { snap: Snap; onCycle: () => void; onDrag: (dy: number) => void }): JSX.Element {
  const P = params.value;
  let dragY = 0;
  let dragging = false;

  return (
    <div class="sheet-chrome">
      <button
        type="button"
        class="sheet-handle"
        data-testid="sheet-handle"
        aria-label={
          props.snap === 'peek' ? S.shell.snapPeek : props.snap === 'half' ? S.shell.snapHalf : S.shell.snapFull
        }
        aria-expanded={props.snap !== 'peek'}
        onPointerDown={(e) => {
          dragging = true;
          dragY = (e as PointerEvent).clientY;
        }}
        onPointerUp={(e) => {
          if (!dragging) return;
          dragging = false;
          props.onDrag((e as PointerEvent).clientY - dragY);
        }}
        onClick={() => props.onCycle()}
      >
        <span class="grabber" aria-hidden="true" />
      </button>

      <div class="peek-row">
        <div class="peek-theta">
          <Slider
            label={<Rich text={S.controls.thetaShort} />}
            ariaLabel={S.a11y.incidenceDegrees}
            min={0}
            max={89.9}
            step={0.1}
            value={theta.value}
            onInput={(v) => setTheta(v)}
            format={(v) => `${v.toFixed(1)}°`}
            testId="theta-slider"
          />
        </div>
        <div class="segmented" role="group" aria-label={S.controls.pol}>
          {(['TE', 'TM'] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={P.pol === p}
              class={P.pol === p ? 'is-active' : ''}
              onClick={() => setPol(p)}
            >
              {p}
            </button>
          ))}
        </div>
        <button
          type="button"
          class="tbtn primary peek-play"
          data-testid="play-toggle"
          aria-label={playing.value ? S.transport.pause : S.transport.play}
          onClick={togglePlay}
        >
          {playing.value ? <IconPause /> : <IconPlay />}
        </button>
      </div>
    </div>
  );
}
