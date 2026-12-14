/**
 * Field Animation tab — two live maps (E and H) of the phasor cache.
 *
 * Layout (Phase 1 §4.1/§4.2): the two canvases and the transport bar are one
 * "stage". On a phone the transport sits between the two canvases (E, transport,
 * H) so Play is visible without scrolling; on a wide monitor the live-values
 * panel fills the space to the right of the maps.
 *
 * The rAF loop owns the clock: it advances anim.phase at `speed` x one cycle per
 * 3 s, redraws at most 30 fps, writes the phi read-out straight into the DOM and
 * pushes the phase to the transport slider, so playing does not re-render Preact.
 */
import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import type { FieldCache } from '../../core/fields';
import { drawMap, mapSource, type MapSource, type Quiver } from '../../render/fieldmap';
import { sig } from '../../lib/format';
import { S } from '../../i18n/en';
import {
  activeEComp,
  activeHComp,
  anim,
  eComp,
  eCompOptions,
  emitPhase,
  fieldCache,
  hComp,
  hCompOptions,
  params,
  redrawTick,
  requestRedraw,
  setView,
  speed,
  type CompKey,
} from '../../state/store';
import { useResizeRedraw } from '../../lib/useResizeRedraw';
import { Field, NumField, Select, Toggle } from '../widgets';
import { Group } from '../Group';
import { Rich } from '../Rich';
import { TransportBar } from '../TransportBar';
import { LivePanel } from '../SummaryBar';

const PERIOD_S = 3;

const compText = (field: 'E' | 'H', c: CompKey): string =>
  c === 'mag' ? `|*${field}*|` : `*${field}*_{${c}}`;

export function AnimationTab(): JSX.Element {
  const cache = fieldCache.value;
  const P = params.value;
  const eC = activeEComp.value;
  const hC = activeHComp.value;

  const stage = useRef<HTMLDivElement>(null);
  const eCanvas = useRef<HTMLCanvasElement>(null);
  const hCanvas = useRef<HTMLCanvasElement>(null);
  const phiLbl = useRef<HTMLSpanElement>(null);
  const srcRef = useRef<{ e: MapSource | null; h: MapSource | null; q: Quiver | undefined; capE: string; capH: string }>(
    { e: null, h: null, q: undefined, capE: '', capH: '' },
  );
  const drawFlag = useRef(true);

  const waveSuffix = ((): string => {
    const on: string[] = [];
    if (P.view.show_incident) on.push(S.animation.incident.toLowerCase());
    if (P.view.show_reflected) on.push(S.animation.reflected.toLowerCase());
    if (P.view.show_transmitted) on.push(S.animation.transmitted.toLowerCase());
    if (on.length === 3) return S.animation.totals;
    if (on.length === 1 && P.view.show_incident) return S.animation.incidentOnly;
    if (on.length === 1 && P.view.show_reflected) return S.animation.reflectedOnly;
    if (on.length === 1 && P.view.show_transmitted) return S.animation.transmittedOnly;
    return on.join(' + ');
  })();

  const buildSources = (ph: FieldCache | null, ec: CompKey, hc: CompKey): void => {
    if (!ph) {
      srcRef.current = { e: null, h: null, q: undefined, capE: '', capH: '' };
      return;
    }
    const e = mapSource(ph, ec, 'E');
    const h = mapSource(ph, hc, 'H');
    const inPlane = ph.S.pol === 'TM' && ph.S.P.view.quiver;
    const q: Quiver | undefined = inPlane
      ? { reX: ph.E.re.x, imX: ph.E.im.x, reZ: ph.E.re.z, imZ: ph.E.im.z }
      : undefined;
    srcRef.current = {
      e,
      h,
      q,
      capE: `${compText('E', ec)} [V/m] — ${waveSuffix}`,
      capH: `${compText('H', hc)} [A/m] — ${waveSuffix}`,
    };
    drawFlag.current = true;
  };

  useEffect(() => {
    buildSources(cache, eC, hC);
    drawFlag.current = true;
    // waveSuffix is recomputed from params on each render.
  }, [cache, eC, hC, P.view.quiver, P.view.show_incident, P.view.show_reflected, P.view.show_transmitted]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    let acc = 0;
    let emitAcc = 0;
    const onResize = (): void => {
      drawFlag.current = true;
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);

    const draw = (): void => {
      const { e, h, q, capE, capH } = srcRef.current;
      const ph = anim.phase;
      if (e && eCanvas.current) drawMap(eCanvas.current, e, ph, { quiver: q, caption: capE });
      if (h && hCanvas.current) drawMap(hCanvas.current, h, ph, { quiver: q, caption: capH });
      if (phiLbl.current) phiLbl.current.textContent = `${(((ph * 180) / Math.PI) % 360).toFixed(0)}°`;
    };

    const tick = (t: number): void => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      acc += dt;
      emitAcc += dt;
      if (anim.playing) {
        anim.phase = (anim.phase + (speed.value * 2 * Math.PI * dt) / PERIOD_S) % (2 * Math.PI);
        if (emitAcc >= 0.1) {
          emitAcc = 0;
          emitPhase(((anim.phase * 180) / Math.PI) % 360);
        }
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
      document.removeEventListener('fullscreenchange', onResize);
    };
    // Mounted once on purpose: the loop reads anim, speed and srcRef live.
  }, []);

  useEffect(() => {
    void redrawTick.value;
    drawFlag.current = true;
  }, [redrawTick.value]);

  // Every canvas box is observed on its own: a sheet snap, a drawer toggle or a
  // rotation can resize a map without the window or the shell changing (B1a).
  useResizeRedraw(eCanvas, requestRedraw);
  useResizeRedraw(hCanvas, requestRedraw);

  const compOptions = (o: CompKey[], field: 'E' | 'H'): Array<{ value: string; label: string }> =>
    o.map((c) => ({ value: c, label: compText(field, c) }));

  return (
    <div class="tab-body anim-tab">
      <div class="anim-controls">
        <Field label={S.animation.waves}>
          <div class="row wrap gap-sm">
            <Toggle
              label={
                <>
                  <span class="dot dot-incident" aria-hidden="true" />
                  {S.animation.incident}
                </>
              }
              checked={P.view.show_incident}
              onChange={(v) => setView({ show_incident: v })}
            />
            <Toggle
              label={
                <>
                  <span class="dot dot-reflected" aria-hidden="true" />
                  {S.animation.reflected}
                </>
              }
              checked={P.view.show_reflected}
              onChange={(v) => setView({ show_reflected: v })}
            />
            <Toggle
              label={
                <>
                  <span class="dot dot-transmitted" aria-hidden="true" />
                  {S.animation.transmitted}
                </>
              }
              checked={P.view.show_transmitted}
              onChange={(v) => setView({ show_transmitted: v })}
            />
          </div>
        </Field>

        <Group title={S.animation.advanced} collapsible defaultOpen={false}>
        <div class="row wrap gap-sm">
          <Toggle
            label={S.animation.quiver}
            checked={P.view.quiver}
            onChange={(v) => {
              setView({ quiver: v });
              requestRedraw();
            }}
          />
          <Field label={<Rich text={S.animation.eMap} />}>
            <Select value={eC} options={compOptions(eCompOptions.value, 'E')} onChange={(v) => (eComp.value = v as CompKey)} />
          </Field>
          <Field label={<Rich text={S.animation.hMap} />}>
            <Select value={hC} options={compOptions(hCompOptions.value, 'H')} onChange={(v) => (hComp.value = v as CompKey)} />
          </Field>
          <Field label={<Rich text={S.animation.window} />}>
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
        </Group>
      </div>

      <div class="anim-body">
        <div class="anim-stage" ref={stage}>
          <div class="map-cell map-e" data-testid="field-map-e">
            <canvas ref={eCanvas} class="fieldmap" />
          </div>
          <TransportBar stageRef={stage} />
          <div class="map-cell map-h" data-testid="field-map-h">
            <canvas ref={hCanvas} class="fieldmap" />
          </div>
        </div>
        <LivePanel />
      </div>

      <div class="anim-strip mono">
        <span>
          φ = <span ref={phiLbl}>0°</span>
        </span>
        {cache ? (
          <span>
            <Rich text={S.status.maxE} /> = <Rich text={`${sig(cache.limE.mag, 4)} V/m`} /> · <Rich text={S.status.maxH} /> ={' '}
            <Rich text={`${sig(cache.limH.mag, 4)} A/m`} />
          </span>
        ) : null}
        {cache?.clamped ? <span class="warn-text">{S.animation.clamped}</span> : null}
        {P.pol === 'TE' && P.view.quiver ? <span class="warn-text">{S.animation.quiverTe}</span> : null}
        {!cache ? <span class="warn-text">{S.status.invalid}</span> : null}
      </div>
    </div>
  );
}
