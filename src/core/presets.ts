/**
 * The 10 presets — exact values from applyPreset in gui/EM_VirtualLab.m.
 * Preset 3 uses atand(1.5) at full precision; preset 10 uses the GUI literal
 * 43.0887 deg (the GUI wins over the prompt table, per the operating rules).
 */
import type { Mode, Pol } from './defaults';

export interface Preset {
  id: string;
  mode: Mode;
  pol: Pol;
  theta_i_deg: number;
  eps1: number;
  mu1: number;
  sigma1: number;
  eps2: number;
  mu2: number;
  sigma2: number;
}

const base = { eps1: 1, mu1: 1, sigma1: 0, mu2: 1, sigma2: 0 };

export const PRESETS: Preset[] = [
  { id: 'p1', mode: 'dielectric', pol: 'TE', theta_i_deg: 0, ...base, eps2: 2.25 },
  { id: 'p2', mode: 'dielectric', pol: 'TE', theta_i_deg: 45, ...base, eps2: 2.25 },
  {
    id: 'p3',
    mode: 'dielectric',
    pol: 'TM',
    theta_i_deg: (Math.atan(1.5) * 180) / Math.PI,
    ...base,
    eps2: 2.25,
  },
  { id: 'p4', mode: 'dielectric', pol: 'TE', theta_i_deg: 60, eps1: 2.25, mu1: 1, sigma1: 0, eps2: 1, mu2: 1, sigma2: 0 },
  { id: 'p5', mode: 'pec', pol: 'TE', theta_i_deg: 0, ...base, eps2: 2.25 },
  { id: 'p6', mode: 'pec', pol: 'TE', theta_i_deg: 45, ...base, eps2: 2.25 },
  { id: 'p7', mode: 'pec', pol: 'TM', theta_i_deg: 45, ...base, eps2: 2.25 },
  { id: 'p8', mode: 'dielectric', pol: 'TE', theta_i_deg: 45, ...base, eps2: 4.4, sigma2: 0.02 },
  { id: 'p9', mode: 'dielectric', pol: 'TM', theta_i_deg: 30, ...base, eps2: 81, sigma2: 4 },
  { id: 'p10', mode: 'dielectric', pol: 'TE', theta_i_deg: 43.0887, ...base, eps2: 2.25, mu2: 4 },
];