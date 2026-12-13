/**
 * Field Animation tab — two live maps (E and H) of the phasor cache.
 *
 * The rAF loop owns the clock: it advances anim.phase at `speed` × one cycle per
 * 3 s, redraws at most 30 fps and writes the φ read-out straight into the DOM, so
 * playing does not re-render the Preact tree. Counterpart of the MATLAB tab of
 * the same name (minus the removed k_i/k_r/k_t arrows).
 */
import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import type { FieldCache } from '../../core/fields';
import { drawMap, mapSource, type MapSource, type Quiver } from '../../render/fieldmap';
import { g6 } from '../../lib/format';
import { S } from '../../i18n/en';
import {
  activeEComp,
  activeHComp,
  anim,
  eComp,
  eCompOptions,
  fieldCache,
  hComp,
  hCompOptions,
  params,
  redrawTick,
  requestRedraw,
  setView,
  single,
  speed,
  type CompKey,
} from '../../state/store';
import { Field, NumField, Select, Toggle } from '../widgets';

const PERIOD_S = 3;

export function AnimationTab(): JSX.Element {
  const cache = fieldCache.value;
  const S0 = single.value;
  const P = params.value;
  const eC = activeEComp.value;
  const hC = activeHComp.value;

  const eCanvas = useRef<HTMLCanvasElement>(null);
  const hCanvas = useRef<HTMLCanvasElement>(null);
  const phiLbl = useRef<HTMLSpanElement>(null);
  const srcRef = useRef<{ e: MapSource | null; h: MapSource | null; q: Quiver | undefined }>({ e: null, h: null, q: undefined });
  const drawFlag = useRef(true);

  /** Pick the E/H sources for the current cache and component selection. */
  const buildSources = (ph: FieldCache | null, ec: CompKey, hc: CompKey): void => {
    if (!ph) {
      srcRef.current = { e: null, h: null, q: undefined };
      return;
    }
    const e = mapSource(ph, ec, 'E');
    const h = mapSource(ph, hc, 'H');
    const inPlane = ph.S.pol === 'TM' && ph.S.P.view.quiver;
    const q: Quiver | undefined = inPlane
      ? { reX: ph.E.re.x, imX: ph.E.im.x, reZ: ph.E.re.z, imZ: ph.E.im.z }
      : undefined;
    srcRef.current = { e, h, q };
    drawFlag.current = true;
  };

  useEffect(() => {
    buildSources(cache, eC, hC);
    drawFlag.current = true;
  }, [cache, eC, hC, P.view.quiver]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    let acc = 0;
    const onResize = (): void => {
      drawFlag.current = true;
    };
    window.addEventListener('resize', onResize);

    const draw = (): void => {
      const { e, h, q } = srcRef.current;
      const ph = anim.phase;
      if (e && eCanvas.current) drawMap(eCanvas.current, e, ph, { quiver: q });
      if (h && hCanvas.current) drawMap(hCanvas.current, h, ph, { quiver: q });
      if (phiLbl.current) phiLbl.current.textContent = `${(((ph * 180) / Math.PI) % 360).toFixed(0)}°`;
    };

    const tick = (t: number): void => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      acc += dt;
      if (anim.playing) {
        anim.phase = (anim.phase + (speed.value * 2 * Math.PI * dt) / PERIOD_S) % (2 * Math.PI);
        if (acc >= 1 / 30) {
          acc = 0;
          draw();
        }
      } else if (drawFlag.current) {
        drawFlag.current = false;
        draw();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
    // Mounted once on purpose: the loop reads anim, speed and srcRef live, so it
    // must not be torn down and rebuilt on every parameter change.
  }, []);

  /** The sidebar's phase slider writes here (degrees). */
  useEffect(() => {
    const t = redrawTick.value;
    void t;
    drawFlag.current = true;
  }, [redrawTick.value]);

  const compOptions = (o: CompKey[], field: 'E' | 'H'): Array<{ value: string; label: string }> =>
    o.map((c) => ({ value: c, label: c === 'mag' ? `${field === 'E' ? '|E|' : '|H|'}` : `${field}_${c}` }));

  return (
    <div class="tab-body anim-tab">
      <div class="anim-controls">
        <Field label={S.animation.waves}>
          <div class="row wrap gap-sm">
            <Toggle
              label={S.animation.incident}
              checked={P.view.show_incident}
              onChange={(v) => setView({ show_incident: v })}
            />
            <Toggle
              label={S.animation.reflected}
              checked={P.view.show_reflected}
              onChange={(v) => setView({ show_reflected: v })}
            />
            <Toggle
              label={S.animation.transmitted}
              checked={P.view.show_transmitted}
              onChange={(v) => setView({ show_transmitted: v })}
            />
            <Toggle
              label={S.animation.quiver}
              checked={P.view.quiver}
              onChange={(v) => {
                setView({ quiver: v });
                requestRedraw();
              }}
            />
          </div>
        </Field>

        <div class="row wrap gap-sm">
          <Field label={S.animation.eMap}>
            <Select value={eC} options={compOptions(eCompOptions.value, 'E')} onChange={(v) => (eComp.value = v as CompKey)} />
          </Field>
          <Field label={S.animation.hMap}>
            <Select value={hC} options={compOptions(hCompOptions.value, 'H')} onChange={(v) => (hComp.value = v as CompKey)} />
          </Field>
          <Field label={S.animation.window}>
            <NumField
              value={P.view.win_z}
              min={0.5}
              max={20}
              onCommit={(v) => setView({ win_z: v, win_x: Math.max(0.75 * v, 0.5) })}
              suffix="λ₀"
              width="90px"
            />
          </Field>
        </div>
      </div>

      <div class="maps">
        <div class="map-cell">
          <canvas ref={eCanvas} class="fieldmap" />
        </div>
        <div class="map-cell">
          <canvas ref={hCanvas} class="fieldmap" />
        </div>
      </div>

      <div class="readout mono">
        <span>
          φ = <span ref={phiLbl}>0°</span>
        </span>
        <span>f = {g6(P.f_Hz)} Hz</span>
        <span>λ₀ = {g6(S0 ? S0.lambda0 : NaN)} m</span>
        <span>regime: {S0 ? S.regimes[S0.regime] : '—'}</span>
        <span>
          θi = {g6(S0 ? S0.theta_i_deg : NaN)}° · θr = {g6(S0 ? S0.theta_r_deg : NaN)}°
          {S0 && !S0.is_PEC ? ` · θt = ${S0.is_TIR ? 'evanescent' : g6(S0.theta_t_deg) + '°'}` : ' · θt = —'}
        </span>
        {cache ? (
          <span>
            max |E| = {g6(cache.limE.mag)} V/m · max |H| = {g6(cache.limH.mag)} A/m
          </span>
        ) : null}
        {cache?.clamped ? <span class="warn-text">{S.animation.clamped}</span> : null}
        {P.pol === 'TE' && P.view.quiver ? <span class="warn-text">{S.animation.quiverTe}</span> : null}
        {!cache ? <span class="warn-text">{S.status.invalid}</span> : null}
      </div>
    </div>
  );
}