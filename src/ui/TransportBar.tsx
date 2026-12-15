/**
 * The transport bar, attached to the canvases instead of buried in the sidebar
 * (Phase 1 §4.2): Play/Pause, phase reset, the phase slider, the four speed
 * buttons and a full-screen toggle for the maps. Identical on desktop and phone.
 *
 * The phase slider is DOM-owned (the animation clock writes into it), so playing
 * never re-renders the tree — the same trick the sidebar used before this move.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import {
  onPhaseChange,
  phaseDegrees,
  playing,
  resetPhase,
  setPhaseDeg,
  setTheta,
  speed,
  theta,
  togglePlay,
} from '../state/store';
import { Slider } from './widgets';
import { Rich } from './Rich';
import { IconExitFullscreen, IconFullscreen, IconPause, IconPlay, IconReset } from './icons';

const SPEEDS = [0.25, 0.5, 1, 2];

export function TransportBar(props: { stageRef?: { current: HTMLElement | null }; variant?: 'docked' | 'panel'; extra?: JSX.Element }): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const canFullscreen = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;

  const showPhase = (deg: number): void => {
    if (input.current) {
      input.current.value = String(deg);
      input.current.style.setProperty('--p', `${(deg / 360) * 100}%`);
    }
    if (value.current) value.current.textContent = `${deg.toFixed(0)}°`;
  };

  useEffect(() => onPhaseChange(showPhase), []);
  useEffect(() => {
    showPhase(phaseDegrees());
  });

  useEffect(() => {
    const onFs = (): void => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = (): void => {
    const el = props.stageRef?.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div class={`transport ${props.variant === 'panel' ? 'is-panel' : ''}`} role="toolbar" aria-label="Animation transport" data-testid="transport">
      <button
        type="button"
        class={`tbtn primary ${playing.value ? 'is-active' : ''}`}
        aria-label={playing.value ? S.transport.pause : S.transport.play}
        data-testid="play-toggle"
        title={`${playing.value ? S.transport.pause : S.transport.play} (Space)`}
        onClick={togglePlay}
      >
        {playing.value ? <IconPause /> : <IconPlay />}
        <span class="tbtn-label">{playing.value ? S.transport.pause : S.transport.play}</span>
      </button>

      <button
        type="button"
        class="tbtn"
        aria-label={S.transport.resetPhase}
        title={`${S.transport.resetPhase} (R)`}
        onClick={resetPhase}
      >
        <IconReset />
        <span class="tbtn-label">
          <Rich text={S.common.phase} /> = 0
        </span>
      </button>

      {fullscreen && props.variant !== 'panel' ? (
        <div class="tphase">
          <Slider
            label={<Rich text={S.controls.thetaShort} />}
            ariaLabel={S.a11y.incidenceDegrees}
            min={0}
            max={89.9}
            step={0.1}
            value={theta.value}
            onInput={(v) => setTheta(v)}
            format={(v) => `${v.toFixed(1)}°`}
            testId="theta-slider-fs"
          />
        </div>
      ) : (
        <div class="tphase">
          <Slider
            label={<Rich text={S.common.phase} />}
            ariaLabel="Phase in degrees"
            min={0}
            max={360}
            step={1}
            value={0}
            onInput={(v) => setPhaseDeg(v)}
            format={(v) => `${v.toFixed(0)}°`}
            inputRef={input}
            valueRef={value}
            manual
          />
        </div>
      )}

      <div class="tspeed" role="group" aria-label={S.transport.speed}>
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            class={`tbtn small ${speed.value === s ? 'is-active' : ''}`}
            aria-pressed={speed.value === s}
            onClick={() => {
              speed.value = s;
            }}
          >
            {s}×
          </button>
        ))}
      </div>

      {props.extra ?? null}

      {canFullscreen && props.variant !== 'panel' ? (
        <button
          type="button"
          class="tbtn"
          aria-label={fullscreen ? S.transport.exitFullscreen : S.transport.fullscreen}
          title={fullscreen ? S.transport.exitFullscreen : S.transport.fullscreen}
          onClick={toggleFullscreen}
        >
          {fullscreen ? <IconExitFullscreen /> : <IconFullscreen />}
        </button>
      ) : null}

      <span class="tkeys">{S.transport.keys}</span>
    </div>
  );
}