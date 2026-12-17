/**
 * Application state: one validated parameter struct (the same P that core/solve
 * takes), plus the derived objects each tab needs. Signals keep the panels in
 * sync with the physics core; every write goes through defaults() so the app can
 * never hand the core an invalid state.
 */
import { computed, signal } from '@preact/signals';
import {
  defaults,
  defaultParams,
  ValidationError,
  type Mode,
  type Params,
  type Pol,
  type ViewParams,
} from '../core/defaults';
import { scalar, solve, type ScalarSolve, type Solve } from '../core/solve';
import { angleSweep, type AngleSweep } from '../core/angleSweep';
import { buildFieldCache, type FieldCache } from '../core/fields';
import { standingWave, type StandingWave } from '../core/standingWave';
import { PRESETS } from '../core/presets';
import { MATERIALS } from '../core/materials';

export type TabId = 'animation' | 'media' | 'standing' | 'sweep' | 'results';
export type CompKey = 'x' | 'y' | 'z' | 'mag';

/** Mutable animation clock. Deliberately not a signal: the rAF loop mutates it
 *  every frame and only the canvas (and one DOM read-out) follow it, so the
 *  Preact tree is not re-rendered 60 times a second. */
export const anim = { phase: 0, playing: false };

export const params = signal<Params>(defaultParams());
export const lastError = signal<string | null>(null);
/** Bumped on every setParams attempt, accepted or not, so form fields can
 *  re-sync their text after a rejected value (see NumField). */
export const revision = signal(0);
/** Bumped by whole-state commands (Reset, preset, material, Swap): a field that
 *  is still showing rejected text drops it, because the user asked for a
 *  different state rather than correcting that field (m2). */
export const editsReset = signal(0);
const savedTab = ((): TabId => {
  try {
    const v = window.localStorage.getItem('emlab.lastTab');
    if (v === 'animation' || v === 'media' || v === 'standing' || v === 'sweep' || v === 'results') return v;
  } catch {
    /* storage unavailable: default tab */
  }
  return 'animation';
})();

export const tab = signal<TabId>(savedTab);
export const playing = signal(false);
export const speed = signal(1);
export const eComp = signal<CompKey>('y');
export const hComp = signal<CompKey>('x');
export const plotMode = signal<'coef' | 'power'>('coef');
/** Which preset is currently applied; null means "Custom" (Phase 1 §4.4).
 *  The default parameter set is preset p1 (air -> glass, normal incidence). */
export const presetId = signal<string | null>('p1');
/** First-visit onboarding card (owner request): shown once, inside the animation
 *  stage — never over the read-outs or a tab body, where it would swallow
 *  clicks meant for the panels (m1). */
export const startCardOpen = signal(false);

/** Bumped when a panel changes something the canvas must repaint (the phase
 *  slider, a window resize, a new component selection) while the animation is
 *  paused. The rAF loop reads it, so no Preact render is involved. */
export const redrawTick = signal(0);
export function requestRedraw(): void {
  redrawTick.value++;
}

/* ------------------------------------------------------- phase transport */

export type PhaseListener = (deg: number) => void;

const phaseListeners = new Set<PhaseListener>();

/** Subscribe to the animation clock (used by the phase slider, item 9). */
export function onPhaseChange(cb: PhaseListener): () => void {
  phaseListeners.add(cb);
  return () => phaseListeners.delete(cb);
}

/** Push the current phase to DOM subscribers without touching the Preact tree. */
export function emitPhase(deg: number): void {
  for (const cb of phaseListeners) cb(deg);
}

/** Space / the transport button: play-pause without touching the phase. */
export function togglePlay(): void {
  playing.value = !playing.value;
  anim.playing = playing.value;
}

/** ← / → in the transport bar: step the phase (wraps) and pause. */
export function nudgePhase(deltaDeg: number): void {
  const next = (phaseDegrees() + deltaDeg + 720) % 360;
  setPhaseDeg(next);
}

/** Drag the phase slider: set φ and pause (the plan keeps that behaviour). */
export function setPhaseDeg(deg: number): void {
  anim.phase = (deg * Math.PI) / 180;
  playing.value = false;
  anim.playing = false;
  requestRedraw();
}

/** Current phase in degrees (the slider's seed value after a re-render). */
export function phaseDegrees(): number {
  return (((anim.phase * 180) / Math.PI) % 360 + 360) % 360;
}

/** ⟲ φ = 0: reset the phase without stopping playback. */
export function resetPhase(): void {
  anim.phase = 0;
  emitPhase(0);
  requestRedraw();
}

/** The scalar incidence angle. Params allows an array (angle sweeps); the app
 *  always drives a single angle, so the panels read this. */
export const theta = computed<number>(() => {
  const t = params.value.theta_i_deg;
  return Array.isArray(t) ? (t[0] ?? 0) : t;
});

/** The two E/H component menus, exactly as the MATLAB app builds them. */
export const eCompOptions = computed<CompKey[]>(() =>
  params.value.pol === 'TE' ? ['y', 'mag'] : ['x', 'z', 'mag'],
);
export const hCompOptions = computed<CompKey[]>(() =>
  params.value.pol === 'TE' ? ['x', 'z', 'mag'] : ['y', 'mag'],
);
export const activeEComp = computed<CompKey>(() => {
  const o = eCompOptions.value;
  return o.includes(eComp.value) ? eComp.value : o[0]!;
});
export const activeHComp = computed<CompKey>(() => {
  const o = hCompOptions.value;
  return o.includes(hComp.value) ? hComp.value : o[0]!;
});

/** Parameter write: merge, validate, commit or report. Never leaves an invalid
 *  state in place — the panels keep the last good numbers. */
export function setParams(patch: Record<string, unknown>): void {
  const cur = params.value;
  const merged: Record<string, unknown> = { ...(cur as unknown as Record<string, unknown>), ...patch };
  for (const key of ['view', 'limits'] as const) {
    if (key in patch && patch[key] && typeof patch[key] === 'object') {
      merged[key] = { ...(cur[key] as object), ...(patch[key] as object) };
    }
  }
  try {
    params.value = defaults(merged);
    lastError.value = null;
  } catch (e) {
    lastError.value = e instanceof ValidationError ? `${e.code}: ${e.message}` : String(e);
  }
  revision.value++;
}

export function setMedia(which: 1 | 2, patch: { eps?: number; mu?: number; sigma?: number }): void {
  const p: Record<string, unknown> = {};
  if (patch.eps !== undefined) p[`eps${which}`] = patch.eps;
  if (patch.mu !== undefined) p[`mu${which}`] = patch.mu;
  if (patch.sigma !== undefined) p[`sigma${which}`] = patch.sigma;
  setParams(p);
  presetId.value = null;
}

export function setMode(mode: Mode): void {
  setParams({ mode });
  presetId.value = null;
}

export function setPol(pol: Pol): void {
  setParams({ pol });
  presetId.value = null;
}

export function setTheta(theta: number): void {
  setParams({ theta_i_deg: theta });
  presetId.value = null;
}

export function setFrequency(f_Hz: number): void {
  setParams({ f_Hz });
  presetId.value = null;
}

export function setView(patch: Partial<ViewParams>): void {
  setParams({ view: patch });
}

export function swapMedia(): void {
  editsReset.value++;
  const P = params.value;
  setParams({
    eps1: P.eps2,
    mu1: P.mu2,
    sigma1: P.sigma2,
    eps2: P.eps1,
    mu2: P.mu1,
    sigma2: P.sigma1,
  });
  presetId.value = null;
}

export function applyPreset(id: string): void {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) return;
  const { id: _id, ...rest } = p;
  editsReset.value++;
  setParams({ ...rest });
  presetId.value = id;
}

export function applyMaterial(id: string): void {
  const m = MATERIALS.find((x) => x.id === id);
  if (!m) return;
  editsReset.value++;
  setParams({ eps2: m.eps, mu2: m.mu, sigma2: m.sigma });
}

export function resetAll(): void {
  editsReset.value++;
  params.value = defaultParams();
  lastError.value = null;
  anim.phase = 0;
  presetId.value = 'p1';
}

export function gotoNormal(): void {
  setTheta(0);
}

/** Jump to the Brewster angle when this configuration has one. */
export function gotoBrewster(): void {
  const S = solution.value.S;
  if (S && Number.isFinite(S.theta_B_deg)) setTheta(S.theta_B_deg);
}

export function gotoCritical(): void {
  const S = solution.value.S;
  if (S && Number.isFinite(S.theta_c_deg)) setTheta(S.theta_c_deg);
}

/** The vector solve for the current parameters. */
export const solution = computed<{ S: Solve | null; err: string | null }>(() => {
  try {
    return { S: solve(params.value), err: null };
  } catch (e) {
    return { S: null, err: e instanceof Error ? e.message : String(e) };
  }
});

/** Scalar view (one incidence angle) used by fields, standing wave and panels. */
export const single = computed<ScalarSolve | null>(() => {
  const r = solution.value;
  if (!r.S) return null;
  try {
    return scalar(r.S, 0);
  } catch {
    return null;
  }
});

/** Both polarizations solved exactly at the current angle. The 0.5° sweep grid
 *  cannot answer "what is |Γ|TM right now" — its nearest point to the Brewster
 *  angle 56.31° is 56.5°, which is why the formula panel read 0.002 while the
 *  headline read 0.0000 (m4). Two scalar solves cost microseconds. */
export const bothPol = computed<{ TE: ScalarSolve; TM: ScalarSolve } | null>(() => {
  const P = params.value;
  try {
    return { TE: scalar(solve({ ...P, pol: 'TE' }), 0), TM: scalar(solve({ ...P, pol: 'TM' }), 0) };
  } catch {
    return null;
  }
});

/** Phasor cache for the animation grid (only built when that tab reads it). */
export const fieldCache = computed<FieldCache | null>(() => {
  const S = single.value;
  if (!S) return null;
  try {
    return buildFieldCache(S, params.value.view);
  } catch {
    return null;
  }
});

/** Standing-wave data on the display window. */
export const standing = computed<StandingWave | null>(() => {
  const S = single.value;
  if (!S) return null;
  try {
    const wz = params.value.view.win_z * S.lambda0;
    const n = 601;
    const z: number[] = new Array(n);
    for (let i = 0; i < n; i++) z[i] = -0.75 * wz + (i * wz) / (n - 1);
    return standingWave(S, z);
  } catch {
    return null;
  }
});

/** Coefficients versus angle for both polarizations (computed on demand: the
 *  numeric Brewster search alone costs a few thousand evaluations). */
export const sweep = computed<AngleSweep | null>(() => {
  const r = solution.value;
  if (!r.S) return null;
  try {
    return angleSweep(params.value);
  } catch {
    return null;
  }
});

/** Human-readable current angle of the numeric Brewster search. */
export const brewsterNote = computed<string>(() => {
  const S = solution.value.S;
  if (!S) return '';
  if (Number.isNaN(S.theta_B_deg)) return 'none';
  return S.theta_B_src;
});
