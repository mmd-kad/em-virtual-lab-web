/**
 * Default parameters and the single validation entry point — port of
 * core/em_defaults.m. No physics lives here.
 *
 * Error codes mirror the MATLAB error identifiers (em_defaults:badMode etc.)
 * so tests and localized messages stay traceable to the repository.
 */
import { CONSTANTS, type Constants } from './constants';

export type Mode = 'dielectric' | 'pec';
export type Pol = 'TE' | 'TM';

export interface Limits {
  eps: [number, number];
  mu: [number, number];
  sigma: [number, number];
  theta_deg: [number, number];
  f_Hz: [number, number];
  win_lambda0: [number, number];
  grid_pts: [number, number];
  speed: [number, number];
}

export interface ViewParams {
  /** Total x extent in lambda0. */
  win_x: number;
  /** Total z extent in lambda0 (0.75 above the interface, 0.25 below). */
  win_z: number;
  Nx: number;
  Nz: number;
  show_incident: boolean;
  show_reflected: boolean;
  show_transmitted: boolean;
  /** Initial animation phase [rad]. */
  phi0: number;
  /** Legacy MATLAB phase step per frame; the web loop is time-based (PORT_NOTES). */
  dphi: number;
  speed: number;
  /** '' = automatic per polarization. */
  e_comp: string;
  h_comp: string;
  quiver: boolean;
}

export interface Params {
  mode: Mode;
  pol: Pol;
  f_Hz: number;
  /** Scalar for a single solve; array for angle sweeps. Degrees at the API boundary. */
  theta_i_deg: number | number[];
  eps1: number;
  mu1: number;
  sigma1: number;
  eps2: number;
  mu2: number;
  sigma2: number;
  const: Constants;
  limits: Limits;
  view: ViewParams;
}

export type ValidationCode =
  | 'badOverride'
  | 'badMode'
  | 'badPol'
  | 'badFreq'
  | 'freqRange'
  | 'badTheta'
  | 'thetaRange'
  | 'badeps1'
  | 'badmu1'
  | 'badeps2'
  | 'badmu2'
  | 'eps1Range'
  | 'mu1Range'
  | 'eps2Range'
  | 'mu2Range'
  | 'badsigma1'
  | 'badsigma2'
  | 'sigma1Range'
  | 'sigma2Range'
  | 'badWinX'
  | 'badWinZ'
  | 'badNx'
  | 'badNz'
  | 'badSpeed'
  | 'badDphi'
  | 'badFlag';

export class ValidationError extends Error {
  readonly code: ValidationCode;
  constructor(code: ValidationCode, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

export const DEFAULT_LIMITS: Limits = {
  eps: [1e-6, 1e4],
  mu: [1e-6, 1e4],
  sigma: [0, 1e9],
  theta_deg: [0, 89.9],
  f_Hz: [1e6, 1e11],
  win_lambda0: [0.5, 20],
  grid_pts: [101, 501],
  speed: [0.1, 5],
};

export function defaultParams(): Params {
  return {
    mode: 'dielectric',
    pol: 'TE',
    f_Hz: 1e9,
    theta_i_deg: 0,
    eps1: 1,
    mu1: 1,
    sigma1: 0,
    eps2: 2.25,
    mu2: 1,
    sigma2: 0,
    const: CONSTANTS,
    limits: { ...DEFAULT_LIMITS },
    view: {
      win_x: 3,
      win_z: 4,
      Nx: 241,
      Nz: 241,
      show_incident: true,
      show_reflected: true,
      show_transmitted: true,
      phi0: 0,
      dphi: (2 * Math.PI) / 100,
      speed: 1,
      e_comp: '',
      h_comp: '',
      quiver: false,
    },
  };
}

const isFiniteReal = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/**
 * Merge an override into the defaults and VALIDATE the result.
 * Port of em_defaults(varargin): one-level-deep merge for limits/view.
 */
export function defaults(override?: unknown): Params {
  const P = defaultParams();
  if (override !== undefined && override !== null) {
    if (typeof override !== 'object' || Array.isArray(override)) {
      throw new ValidationError('badOverride', 'Override must be a parameter object.');
    }
    const ov = override as Record<string, unknown>;
    for (const key of Object.keys(ov)) {
      if (!(key in P)) continue; // unknown fields are ignored (MATLAB would add them)
      const val = ov[key];
      const cur = (P as unknown as Record<string, unknown>)[key];
      if (
        cur !== null &&
        typeof cur === 'object' &&
        !Array.isArray(cur) &&
        val !== null &&
        typeof val === 'object' &&
        !Array.isArray(val)
      ) {
        (P as unknown as Record<string, unknown>)[key] = { ...(cur as object), ...(val as object) };
      } else {
        (P as unknown as Record<string, unknown>)[key] = val;
      }
    }
  }

  const L = P.limits;

  // mode
  if (typeof P.mode !== 'string') {
    throw new ValidationError('badMode', "mode must be 'dielectric' or 'pec'.");
  }
  P.mode = P.mode.toLowerCase() as Mode;
  if (P.mode !== 'dielectric' && P.mode !== 'pec') {
    throw new ValidationError('badMode', `mode must be 'dielectric' or 'pec' (got '${P.mode}').`);
  }

  // polarization
  if (typeof P.pol !== 'string') {
    throw new ValidationError('badPol', "pol must be 'TE' or 'TM'.");
  }
  P.pol = P.pol.toUpperCase() as Pol;
  if (P.pol !== 'TE' && P.pol !== 'TM') {
    throw new ValidationError('badPol', `pol must be 'TE' or 'TM' (got '${P.pol}').`);
  }

  // frequency
  if (!isFiniteReal(P.f_Hz)) {
    throw new ValidationError('badFreq', 'f_Hz must be a finite real scalar.');
  }
  if (P.f_Hz < L.f_Hz[0] || P.f_Hz > L.f_Hz[1]) {
    throw new ValidationError('freqRange', `f_Hz = ${P.f_Hz} Hz is outside [${L.f_Hz[0]}, ${L.f_Hz[1]}] Hz.`);
  }

  // incidence angle (scalar or vector)
  const th = Array.isArray(P.theta_i_deg) ? P.theta_i_deg : [P.theta_i_deg];
  if (th.length === 0 || th.some((v) => !isFiniteReal(v))) {
    throw new ValidationError('badTheta', 'theta_i_deg must be a non-empty finite real array.');
  }
  if (th.some((v) => v < L.theta_deg[0] || v > L.theta_deg[1])) {
    throw new ValidationError(
      'thetaRange',
      `theta_i_deg must lie in [${L.theta_deg[0]}, ${L.theta_deg[1]}] deg (90 deg has cos = 0 and is excluded).`,
    );
  }

  // electromagnetic constants of both media
  for (const nm of ['eps1', 'mu1', 'eps2', 'mu2'] as const) {
    const v = P[nm];
    if (!isFiniteReal(v) || v <= 0) {
      throw new ValidationError(`bad${nm}` as ValidationCode, `${nm} must be a finite positive real scalar.`);
    }
    const lim = nm.startsWith('mu') ? L.mu : L.eps;
    if (v < lim[0] || v > lim[1]) {
      throw new ValidationError(`${nm}Range` as ValidationCode, `${nm} = ${v} is outside (0, ${lim[1]}].`);
    }
  }
  for (const nm of ['sigma1', 'sigma2'] as const) {
    const v = P[nm];
    if (!isFiniteReal(v) || v < 0) {
      throw new ValidationError(`bad${nm}` as ValidationCode, `${nm} must be a finite non-negative real scalar [S/m].`);
    }
    if (v > L.sigma[1]) {
      throw new ValidationError(`${nm}Range` as ValidationCode, `${nm} = ${v} S/m is outside [0, ${L.sigma[1]}].`);
    }
  }

  // view parameters
  const V = P.view;
  if (!isFiniteReal(V.win_x) || V.win_x < L.win_lambda0[0] || V.win_x > L.win_lambda0[1]) {
    throw new ValidationError('badWinX', `view.win_x must be in [${L.win_lambda0[0]}, ${L.win_lambda0[1]}] lambda0.`);
  }
  if (!isFiniteReal(V.win_z) || V.win_z < L.win_lambda0[0] || V.win_z > L.win_lambda0[1]) {
    throw new ValidationError('badWinZ', `view.win_z must be in [${L.win_lambda0[0]}, ${L.win_lambda0[1]}] lambda0.`);
  }
  if (!isFiniteReal(V.Nx) || V.Nx < L.grid_pts[0] || V.Nx > L.grid_pts[1] || V.Nx !== Math.round(V.Nx)) {
    throw new ValidationError('badNx', `view.Nx must be an integer in [${L.grid_pts[0]}, ${L.grid_pts[1]}].`);
  }
  if (!isFiniteReal(V.Nz) || V.Nz < L.grid_pts[0] || V.Nz > L.grid_pts[1] || V.Nz !== Math.round(V.Nz)) {
    throw new ValidationError('badNz', `view.Nz must be an integer in [${L.grid_pts[0]}, ${L.grid_pts[1]}].`);
  }
  if (!isFiniteReal(V.speed) || V.speed < L.speed[0] || V.speed > L.speed[1]) {
    throw new ValidationError('badSpeed', `view.speed must be in [${L.speed[0]}, ${L.speed[1]}].`);
  }
  if (!isFiniteReal(V.dphi)) {
    throw new ValidationError('badDphi', 'view.dphi must be a finite scalar [rad].');
  }
  for (const nm of ['show_incident', 'show_reflected', 'show_transmitted', 'quiver'] as const) {
    const v = V[nm];
    if (typeof v !== 'boolean' && !isFiniteReal(v)) {
      throw new ValidationError('badFlag', `view.${nm} must be a boolean.`);
    }
    V[nm] = Boolean(v);
  }
  return P;
}

/** eps_r < 1 is accepted but not a physical passive lossless dielectric (D3). */
export function epsBelowOne(P: Params): boolean {
  return P.eps1 < 1 || (P.mode === 'dielectric' && P.eps2 < 1);
}