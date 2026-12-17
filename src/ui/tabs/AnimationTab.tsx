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
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { FieldCache } from '../../core/fields';
import {
  drawMapChrome,
  drawMapPixels,
  mapGeom,
  mapSource,
  type GeomOpts,
  type MapSource,
  type Quiver,
} from '../../render/fieldmap';
import { fixed, sig } from '../../lib/format';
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
  startCardOpen,
} from '../../state/store';
import { useResizeRedraw } from '../../lib/useResizeRedraw';
import { useMedia } from '../../lib/useMedia';
import { Field, NumField, Select, Toggle } from '../widgets';
import { Rich } from '../Rich';
import { TransportBar } from '../TransportBar';
import { LivePanel } from '../SummaryBar';
import { complexThetaT, constPhaseAngleDeg } from '../../lib/angles';

const PERIOD_S = 3;

const compText = (field: 'E' | 'H', c: CompKey): string =>
  c === 'mag' ? `|*${field}*|` : `*${field}*_{${c}}`;

/** <option> labels must be plain: markup would flatten to a raw "E_z". */
const compPlain = (field: 'E' | 'H', c: CompKey): string =>
  S.compPlain[`${field}${c}`] ?? `${field}${c}`;

export function AnimationTab(): JSX.Element {
  const cache = fieldCache.value;
  const P = params.value;
  const eC = activeEComp.value;
  const hC = activeHComp.value;

  const stage = useRef<HTMLDivElement>(null);
  const eChrome = useRef<HTMLCanvasElement>(null);
  const eAnim = useRef<HTMLCanvasElement>(null);
  const hChrome = useRef<HTMLCanvasElement>(null);
  const hAnim = useRef<HTMLCanvasElement>(null);
  const phiLbl = useRef<HTMLSpanElement>(null);
  const srcRef = useRef<{
    e: MapSource | null;
    h: MapSource | null;
    q: Quiver | undefined;
    capE: string;
    capH: string;
    geom: GeomOpts | undefined;
    ec: CompKey;
    hc: CompKey;
  }>({ e: null, h: null, q: undefined, capE: '', capH: '', geom: undefined, ec: 'y', hc: 'x' });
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
      srcRef.current = { e: null, h: null, q: undefined, capE: '', capH: '', geom: undefined, ec, hc };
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
      geom: {
        pol: ph.S.pol,
        thetaIDeg: ph.S.theta_i_deg,
        // M1: in a lossy medium 2 there is no real θt; the k_t ray then follows
        // the constant-phase direction instead of vanishing from the map.
        thetaTDeg: complexThetaT(ph.S) ? constPhaseAngleDeg(ph.S) : ph.S.theta_t_deg,
        tir: ph.S.is_TIR,
        deltaM: ph.S.delta,
      },
      ec,
      hc,
    };
    drawFlag.current = true;
  };

  useEffect(() => {
    buildSources(cache, eC, hC);
    drawFlag.current = true;
    // waveSuffix is recomputed from params on each render.
  }, [cache, eC, hC, P.view.quiver, P.view.show_incident, P.view.show_reflected, P.view.show_transmitted]);

  // ---- probe (C-08): tap/drag reads the phasor cache at the nearest grid point
  type ProbeCell = 'e' | 'h';
  interface ProbeState {
    cell: ProbeCell;
    ix: number;
    iz: number;
  }
  const [probe, setProbeState] = useState<ProbeState | null>(null);
  const probeRef = useRef<ProbeState | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<number | null>(null);
  const setProbe = (pr: ProbeState | null): void => {
    probeRef.current = pr;
    setProbeState(pr);
  };
  const canvasFor = (cell: ProbeCell): HTMLCanvasElement | null => (cell === 'e' ? eAnim.current : hAnim.current);
  const srcFor = (cell: ProbeCell): MapSource | null => (cell === 'e' ? srcRef.current.e : srcRef.current.h);

  const probePx = (cell: ProbeCell): { px: number; py: number } | null => {
    const pr = probeRef.current;
    if (!pr || pr.cell !== cell) return null;
    const cv = canvasFor(cell);
    const src = srcFor(cell);
    if (!cv || !src) return null;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    const g = mapGeom(cv.clientWidth, cv.clientHeight, src, ctx, compactShellRef.current);
    return { px: g.l + (pr.ix / (src.Nx - 1)) * g.pw, py: g.t + (pr.iz / (src.Nz - 1)) * g.ph };
  };

  const applyZoom = (factor: number): void => {
    const wz = Math.min(20, Math.max(0.5, params.value.view.win_z * factor));
    setView({ win_z: wz, win_x: Math.max(0.75 * wz, 0.5) });
  };

  const updateProbe = (cell: ProbeCell, ox: number, oy: number): void => {
    const cv = canvasFor(cell);
    const src = srcFor(cell);
    if (!cv || !src) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const g = mapGeom(cv.clientWidth, cv.clientHeight, src, ctx);
    const ix = Math.min(src.Nx - 1, Math.max(0, Math.round(((ox - g.l) / g.pw) * (src.Nx - 1))));
    const iz = Math.min(src.Nz - 1, Math.max(0, Math.round(((oy - g.t) / g.ph) * (src.Nz - 1))));
    setProbe({ cell, ix, iz });
  };

  const onProbeDown = (cell: ProbeCell) => (e: PointerEvent): void => {
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    pinchRef.current = null;
    updateProbe(cell, e.offsetX, e.offsetY);
  };
  const onProbeMove = (cell: ProbeCell) => (e: PointerEvent): void => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    const pts = [...pointersRef.current.values()];
    if (pts.length === 2) {
      const d = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      if (pinchRef.current && d > 0) applyZoom(pinchRef.current / d);
      pinchRef.current = d;
    } else {
      updateProbe(cell, e.offsetX, e.offsetY);
    }
  };
  const onProbeUp = (e: PointerEvent): void => {
    pointersRef.current.delete(e.pointerId);
    pinchRef.current = null;
  };

  const resetWin = (): void => setView({ win_z: 4, win_x: 3 });

  // wheel zoom on the maps (passive:false so the page does not scroll)
  useEffect(() => {
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      applyZoom(Math.exp(e.deltaY * 0.0012));
    };
    const els = [eAnim.current, hAnim.current];
    els.forEach((el) => el?.addEventListener('wheel', onWheel, { passive: false }));
    return () => els.forEach((el) => el?.removeEventListener('wheel', onWheel));
    // mounted once; applyZoom reads params live
  }, []);

  const probeVals = (pr: ProbeState): { xN: number; zN: number; E: number; H: number; phase: number; medium: number } | null => {
    const ph = fieldCache.value;
    const src = srcFor(pr.cell);
    if (!ph || !src) return null;
    const q = pr.iz * ph.Nx + pr.ix;
    const compAt = (
      arr: { re: Record<string, Float32Array>; im: Record<string, Float32Array> },
      comp: CompKey,
    ): number => {
      if (comp === 'mag') {
        return Math.hypot(
          arr.re.x![q]!, arr.im.x![q]!, arr.re.y![q]!, arr.im.y![q]!, arr.re.z![q]!, arr.im.z![q]!,
        );
      }
      const k = comp as 'x' | 'y' | 'z';
      return arr.re[k]![q]! * Math.cos(anim.phase) - arr.im[k]![q]! * Math.sin(anim.phase);
    };
    const x = src.xMin + (pr.ix / (src.Nx - 1)) * (src.xMax - src.xMin);
    const z = src.zMin + (pr.iz / (src.Nz - 1)) * (src.zMax - src.zMin);
    const kE = srcRef.current.ec === 'mag' ? 'y' : srcRef.current.ec;
    const phase = (Math.atan2(ph.E.im[kE]![q]!, ph.E.re[kE]![q]!) * 180) / Math.PI;
    return {
      xN: x / src.lambda0,
      zN: z / src.lambda0,
      E: compAt(ph.E, srcRef.current.ec),
      H: compAt(ph.H, srcRef.current.hc),
      phase,
      medium: z < 0 ? 1 : 2,
    };
  };

  const mapAria = (field: 'E' | 'H'): string => {
    const S0 = cache?.S;
    if (!S0) return `${field} map`;
    return S.a11y.mapLabel
      .replace('{field}', field)
      .replace('{pol}', S0.pol)
      .replace('{theta}', fixed(S0.theta_i_deg, 1))
      .replace('{regime}', S.regimes[S0.regime] ?? S0.regime)
      .replace('{gamma}', fixed(S0.absGamma, 2));
  };

  const probeCard = (cell: ProbeCell): JSX.Element | null => {
    if (!probe || probe.cell !== cell) return null;
    const v = probeVals(probe);
    if (!v) return null;
    const src = srcFor(cell);
    return (
      <div class="probe-card" data-testid="probe-card">
        <div class="probe-head">
          <span>{S.probe.title}</span>
          <button type="button" class="probe-close" aria-label={S.probe.close} onClick={() => setProbe(null)}>
            ×
          </button>
        </div>
        <dl class="mono">
          <dt>{S.probe.x}</dt>
          <dd>{fixed(v.xN, 3)}</dd>
          <dt>{S.probe.z}</dt>
          <dd>{fixed(v.zN, 3)}</dd>
          <dt>{S.probe.e}</dt>
          <dd>
            {sig(v.E, 4)} {src?.unit}
          </dd>
          <dt>{S.probe.h}</dt>
          <dd>
            {sig(v.H, 4)} {cell === 'e' ? (srcRef.current.h?.unit ?? 'A/m') : (src?.unit ?? 'A/m')}
          </dd>
          <dt>{S.probe.phase}</dt>
          <dd>{fixed(v.phase, 1)}°</dd>
          <dt>{S.probe.medium}</dt>
          <dd>{v.medium}</dd>
        </dl>
      </div>
    );
  };

  // Frame governor (M-01): rolling EMA of draw time; step the grid down
  // (241 -> 201 -> 161 -> 121) when the frame budget blows, back up when idle.
  const compactShell = useMedia('(max-width: 599px)');
  const compactShellRef = useRef(compactShell);
  compactShellRef.current = compactShell;
  const gov = useRef({ ema: 8, idx: 0, lastAdj: 0 });
  const altRef = useRef(0);
  const lastPhi = useRef('');
  const stageVisible = useRef(true);
  const GRID_STEPS = [241, 201, 181, 161, 121];

  useEffect(() => {
    if (stage.current) {
      stage.current.dataset.grid = `${params.value.view.Nx}x${params.value.view.Nz}`;
      const startIdx = GRID_STEPS.indexOf(params.value.view.Nx);
      gov.current.idx = startIdx >= 0 ? startIdx : 0;
      // phones start one grid step down: 241^2 is oversampled at ~370px wide
      if (window.matchMedia('(max-width: 599px)').matches && params.value.view.Nx === 241) {
        gov.current.idx = 2;
        stage.current.dataset.grid = '181x181';
        setView({ Nx: 181, Nz: 181 });
      }
    }
    const io = new IntersectionObserver(
      (es) => {
        stageVisible.current = es.some((e) => e.isIntersecting);
      },
      { threshold: 0.05 },
    );
    if (stage.current) io.observe(stage.current);
    return () => io.disconnect();
    // mounted once
  }, []);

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

    const drawChrome = (): void => {
      const { e, h, capE, capH, geom } = srcRef.current;
      if (e && eChrome.current) drawMapChrome(eChrome.current, e, { caption: capE, geom, compactBar: compactShellRef.current });
      if (h && hChrome.current) drawMapChrome(hChrome.current, h, { caption: capH, geom, compactBar: compactShellRef.current });
    };

    const draw = (withChrome: boolean): void => {
      const t0 = performance.now();
      const { e, h, q, geom } = srcRef.current;
      const ph = anim.phase;
      if (withChrome) drawChrome();
      // alternate maps per frame when playing: halves the per-frame pixel
      // work (each map still updates at 30 fps under the 60 fps cap)
      const turn = altRef.current++ % 2;
      if (e && eAnim.current && (withChrome || turn === 0))
        drawMapPixels(eAnim.current, e, ph, { quiver: q, probe: probePx('e'), compactBar: compactShellRef.current });
      // in-plane E arrows belong on the E map only: on the H map the field is
      // transverse (along y for TM) and the arrows would read as H vectors.
      if (h && hAnim.current && (withChrome || turn === 1))
        drawMapPixels(hAnim.current, h, ph, { probe: probePx('h'), compactBar: compactShellRef.current });
      void geom;
      const phiTxt = `${(((ph * 180) / Math.PI) % 360).toFixed(0)}°`;
      if (phiLbl.current && phiTxt !== lastPhi.current) {
        lastPhi.current = phiTxt;
        phiLbl.current.textContent = phiTxt;
      }
      // governor bookkeeping (playing frames only)
      if (anim.playing) {
        const g = gov.current;
        const dt = performance.now() - t0;
        g.ema = g.ema * 0.9 + dt * 0.1;
        const now = t0;
        if (now - g.lastAdj > 900 && g.ema > 22 && g.idx < GRID_STEPS.length - 1) {
          g.idx += 1;
          g.lastAdj = now;
          const n = GRID_STEPS[g.idx]!;
          if (stage.current) stage.current.dataset.grid = `${n}x${n}`;
          setView({ Nx: n, Nz: n });
        } else if (now - g.lastAdj > 5000 && g.ema < 5 && g.idx > 0) {
          g.idx -= 1;
          g.lastAdj = now;
          const n = GRID_STEPS[g.idx]!;
          if (stage.current) stage.current.dataset.grid = `${n}x${n}`;
          setView({ Nx: n, Nz: n });
        }
      }
    };

    const tick = (t: number): void => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      // paused while hidden or off-screen (M-01): the clock does not advance
      if (document.hidden || !stageVisible.current) return;
      acc += dt;
      emitAcc += dt;
      if (anim.playing) {
        anim.phase = (anim.phase + (speed.value * 2 * Math.PI * dt) / PERIOD_S) % (2 * Math.PI);
        if (emitAcc >= 0.1) {
          emitAcc = 0;
          emitPhase(((anim.phase * 180) / Math.PI) % 360);
        }
        if (acc >= 1 / 60) {
          acc = 0;
          const chrome = drawFlag.current;
          drawFlag.current = false;
          draw(chrome);
        }
      } else if (drawFlag.current) {
        drawFlag.current = false;
        draw(true);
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
  useResizeRedraw(eAnim, requestRedraw);
  useResizeRedraw(hAnim, requestRedraw);

  const compOptions = (o: CompKey[], field: 'E' | 'H'): Array<{ value: string; label: string }> =>
    o.map((c) => ({ value: c, label: compPlain(field, c) }));

  return (
    <div class="tab-body anim-tab">
      <div class="anim-controls">
        <div class="wave-bar">
          <div class="wave-chips" role="group" aria-label={S.animation.waves}>
            <button
              type="button"
              class="wave-chip"
              aria-pressed={P.view.show_incident}
              onClick={() => setView({ show_incident: !P.view.show_incident })}
            >
              <span class="dot dot-incident" aria-hidden="true" />
              {S.animation.incident}
            </button>
            <button
              type="button"
              class="wave-chip"
              aria-pressed={P.view.show_reflected}
              onClick={() => setView({ show_reflected: !P.view.show_reflected })}
            >
              <span class="dot dot-reflected" aria-hidden="true" />
              {S.animation.reflected}
            </button>
            <button
              type="button"
              class="wave-chip"
              aria-pressed={P.view.show_transmitted}
              onClick={() => setView({ show_transmitted: !P.view.show_transmitted })}
            >
              <span class="dot dot-transmitted" aria-hidden="true" />
              {S.animation.transmitted}
            </button>
          </div>
          
        </div>
      </div>

      <div class="anim-body">
        <div class="anim-stage" ref={stage}>
          {startCardOpen.value ? (
            <section class="start-card" aria-label={S.start.title} data-testid="start-card">
              <h2>{S.start.title}</h2>
              <ol>
                <li>{S.start.step1}</li>
                <li>{S.start.step2}</li>
                <li>{S.start.step3}</li>
              </ol>
              <button type="button" class="btn primary" onClick={() => (startCardOpen.value = false)} data-testid="start-dismiss">
                {S.start.dismiss}
              </button>
            </section>
          ) : null}
          <div class="map-cell map-e" data-testid="field-map-e">
            <canvas ref={eChrome} class="fieldmap fieldmap-chrome" aria-hidden="true" />
            <canvas
              ref={eAnim}
              class="fieldmap fieldmap-anim"
              role="img"
              aria-label={mapAria('E')}
              onPointerDown={onProbeDown('e')}
              onPointerMove={onProbeMove('e')}
              onPointerUp={onProbeUp}
              onPointerCancel={onProbeUp}
              onDblClick={resetWin}
            />
            {probeCard('e')}
          </div>
          <TransportBar stageRef={stage} extra={<details class="adv-pop">
            <summary class="adv-summary">{S.animation.advanced}</summary>
            <div class="adv-panel">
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
            </div>
          </details>} />
          <div class="map-cell map-h" data-testid="field-map-h">
            <canvas ref={hChrome} class="fieldmap fieldmap-chrome" aria-hidden="true" />
            <canvas
              ref={hAnim}
              class="fieldmap fieldmap-anim"
              role="img"
              aria-label={mapAria('H')}
              onPointerDown={onProbeDown('h')}
              onPointerMove={onProbeMove('h')}
              onPointerUp={onProbeUp}
              onPointerCancel={onProbeUp}
              onDblClick={resetWin}
            />
            {probeCard('h')}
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
