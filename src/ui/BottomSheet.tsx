/**
 * Compact bottom sheet (B1 §4). Three snap points measured in the plan:
 *   peek ~88px — incidence slider, TE/TM switch, Play
 *   half ~45dvh — + frequency, medium model, presets, speed
 *   full ~85dvh — the same plus everything else
 * The handle is a button (keyboard operably cycling the snaps) and also drags
 * with pointer events; collapsed content is `inert` so it cannot be tabbed into.
 */
import { useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { params, playing, setPol, setTheta, theta, togglePlay } from '../state/store';
import { Slider } from './widgets';
import { Controls } from './Controls';
import { TransportBar } from './TransportBar';
import { IconPause, IconPlay } from './icons';
import { Rich } from './Rich';

type Snap = 'peek' | 'half' | 'full';
const ORDER: Snap[] = ['peek', 'half', 'full'];

export function BottomSheet(): JSX.Element {
  const [snap, setSnap] = useState<Snap>('peek');
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; active: boolean }>({ y: 0, active: false });
  const P = params.value;

  const nextLabel = snap === 'peek' ? S.shell.snapPeek : snap === 'half' ? S.shell.snapHalf : S.shell.snapFull;
  const cycle = (): void => setSnap(ORDER[(ORDER.indexOf(snap) + 1) % ORDER.length]!);

  const onPointerDown = (e: PointerEvent): void => {
    drag.current = { y: e.clientY, active: true };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerUp = (e: PointerEvent): void => {
    if (!drag.current.active) return;
    const dy = e.clientY - drag.current.y;
    drag.current.active = false;
    if (dy > 40) setSnap(snap === 'full' ? 'half' : 'peek');
    else if (dy < -40) setSnap(snap === 'peek' ? 'half' : 'full');
  };

  return (
    <section
      class="sheet"
      data-snap={snap}
      data-testid="controls-sheet"
      aria-label={S.shell.controls}
      ref={sheet}
    >
      <div class="sheet-peek">
        <button
          type="button"
          class="sheet-handle"
          aria-label={nextLabel}
          aria-expanded={snap !== 'peek'}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onClick={cycle}
        >
          <span class="grabber" aria-hidden="true" />
        </button>

        <div class="peek-row">
          <div class="peek-theta">
            <Slider
              label={<Rich text={S.controls.thetaShort} />}
              ariaLabel="Incidence angle in degrees"
              min={0}
              max={89.9}
              step={0.1}
              value={theta.value}
              onInput={(v) => setTheta(v)}
              format={(v) => `${v.toFixed(1)}°`}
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

      <div class="sheet-body" inert={snap === 'peek' ? true : undefined}>
        <TransportBar variant="panel" />
        <Controls variant="sheet" />
      </div>
    </section>
  );
}
