/**
 * Angles the panels need but the physics core deliberately leaves undefined.
 *
 * In a lossy medium 2 the transmitted wave has no single real refraction angle:
 * sin(theta_t) is complex, so core/solve.ts keeps theta_t_deg = NaN on purpose
 * (the golden fixtures pin that). What the field still HAS is a fan of
 * constant-phase planes, travelling along (Re kx, Re kz2) — the direction the
 * maps draw and the panels report as such, never as a Snell angle.
 */
import type { ScalarSolve } from '../core/solve';
import { S } from '../i18n/en';
import { sig } from './format';

const DEG = 180 / Math.PI;

/** Direction of the constant-phase planes inside medium 2, in degrees. */
export function constPhaseAngleDeg(S0: ScalarSolve): number {
  return Math.atan2(S0.kx.re, S0.kz2.re) * DEG;
}

/** theta_t exists only in the complex sense (lossy medium 2, not TIR/PEC). */
export function complexThetaT(S0: ScalarSolve): boolean {
  return !S0.is_PEC && !S0.is_TIR && !Number.isFinite(S0.theta_t_deg);
}

/** The theta_t value itself: Snell angle, `evanescent`, `—` for a PEC, or the
 *  constant-phase angle when medium 2 is lossy. */
export function thetaTValue(S0: ScalarSolve, digits = 4): string {
  if (S0.is_PEC) return '—';
  if (S0.is_TIR) return S.status.evanescent;
  if (complexThetaT(S0)) return `${sig(constPhaseAngleDeg(S0), digits)}°`;
  return `${sig(S0.theta_t_deg, digits)}°`;
}

/** Short label for the theta_t row: `*eta*_{1}|*H*|`-style Rich markup. */
export function thetaTLabel(S0: ScalarSolve): string {
  return complexThetaT(S0) ? S.status.thetaTLossy : S.status.thetaT;
}

/** Tooltip for the theta_t value, which explains a constant-phase angle. */
export function thetaTHint(S0: ScalarSolve): string {
  return complexThetaT(S0) ? S.status.thetaTLossyHint : S.status.thetaTHint;
}
