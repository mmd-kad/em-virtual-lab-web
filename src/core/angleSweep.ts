/**
 * Coefficients versus incidence angle for BOTH polarizations — port of
 * core/em_angle_sweep.m.
 */
import { solve, type Solve, type Regime, type BrewsterSrc } from './solve';
import type { Cx } from './complex';
import { defaults, type Params } from './defaults';

export interface SweepPol {
  Gamma: Cx[];
  tau: Cx[];
  R: number[];
  T: number[];
}

export interface AngleSweep {
  theta_deg: number[];
  TE: SweepPol;
  TM: SweepPol;
  absGamma_TE: number[];
  absGamma_TM: number[];
  phaseGamma_TE_deg: number[];
  phaseGamma_TM_deg: number[];
  theta_B_TE_deg: number;
  theta_B_TM_deg: number;
  theta_B_deg: number;
  theta_B_src: BrewsterSrc;
  theta_c_deg: number;
  regimeTE: Regime[];
  regimeTM: Regime[];
  STE: Solve;
  STM: Solve;
}

export function defaultSweepAngles(): number[] {
  const out: number[] = [];
  for (let t = 0; t <= 89.9 + 1e-9; t += 0.5) out.push(Math.round(t * 10) / 10);
  return out;
}

export function angleSweep(input: Params | Record<string, unknown>, thetaDeg?: number[]): AngleSweep {
  const P = defaults(input);
  const theta = (thetaDeg && thetaDeg.length > 0 ? thetaDeg : defaultSweepAngles()).slice();
  const STE = solve({ ...P, pol: 'TE', theta_i_deg: theta });
  const STM = solve({ ...P, pol: 'TM', theta_i_deg: theta });
  const polIsTM = P.pol === 'TM';
  return {
    theta_deg: theta,
    TE: { Gamma: STE.Gamma, tau: STE.tau, R: STE.R, T: STE.T },
    TM: { Gamma: STM.Gamma, tau: STM.tau, R: STM.R, T: STM.T },
    absGamma_TE: STE.absGamma,
    absGamma_TM: STM.absGamma,
    phaseGamma_TE_deg: STE.phaseGamma_deg,
    phaseGamma_TM_deg: STM.phaseGamma_deg,
    theta_B_TE_deg: STE.theta_B_deg,
    theta_B_TM_deg: STM.theta_B_deg,
    theta_B_deg: polIsTM ? STM.theta_B_deg : STE.theta_B_deg,
    theta_B_src: polIsTM ? STM.theta_B_src : STE.theta_B_src,
    theta_c_deg: STE.theta_c_deg,
    regimeTE: STE.regime,
    regimeTM: STM.regime,
    STE,
    STM,
  };
}