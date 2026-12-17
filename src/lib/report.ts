/**
 * The numeric report of the "Results and Theory" tab — a faithful port of
 * updateResults() in gui/EM_VirtualLab.m, including its wording ("no exact
 * Brewster angle", "not applicable (PEC)", …) so a student can put the MATLAB
 * and browser outputs side by side.
 */
import type { ScalarSolve } from '../core/solve';
import type { StandingWave } from '../core/standingWave';
import { cxTxt, eng, fixed, fixedSigned, g6, phaseTxt } from './format';

const ternary = <A, B>(c: boolean, a: A, b: B): A | B => (c ? a : b);

function swrTxt(W: StandingWave): string {
  if (Number.isNaN(W.swr)) return 'not defined (medium 1 is lossy: no periodic standing wave)';
  if (!Number.isFinite(W.swr)) return 'Inf (|Gamma| = 1)';
  return fixed(W.swr, 4);
}

function angTxt(S: ScalarSolve, v: number, otherwise: string): string {
  if (S.is_PEC) return 'not applicable (PEC)';
  if (Number.isNaN(v)) return otherwise;
  return `${fixed(v, 6)} deg`;
}

function firstFew(v: number[], n: number): string {
  return v
    .slice(0, n)
    .map((x) => g6(x))
    .join('  ');
}

export function buildReport(S: ScalarSolve, W: StandingWave | null): string[] {
  const P = S.P;
  const K = P.const;
  const L: string[] = [];
  const pad = (k: string): string => k.padEnd(19, ' ');

  L.push('=== PARAMETERS ===');
  L.push(`${pad('mode')}= ${P.mode}`);
  L.push(`${pad('polarization')}= ${P.pol} (${ternary(P.pol === 'TE', 'horizontal', 'vertical')})`);
  L.push(`${pad('f')}= ${g6(P.f_Hz)} Hz`);
  L.push(`${pad('omega')}= ${g6(S.omega)} rad/s`);
  L.push(`${pad('lambda0')}= ${g6(S.lambda0)} m`);
  L.push(`${pad('eta0')}= ${g6(K.eta0)} ohm`);
  L.push('');

  L.push('=== MEDIA (eps_r, mu_r, sigma) ===');
  L.push(`M1: eps_r = ${g6(P.eps1)}   mu_r = ${g6(P.mu1)}   sigma = ${g6(P.sigma1)} S/m`);
  L.push(`    eps1c = ${cxTxt(S.eps1c.re, S.eps1c.im)}   n1 = ${cxTxt(S.n1.re, S.n1.im)}`);
  L.push(`    eta1 = ${cxTxt(S.eta1.re, S.eta1.im)} ohm   lambda1 = ${g6(S.lambda1)} m   alpha1 = ${cxTxt(S.att1, 0)} Np/m`);
  if (S.is_PEC) {
    L.push('M2: PERFECT CONDUCTOR (eta2 = 0, tau = 0, T = 0, no field for z > 0)');
  } else {
    L.push(`M2: eps_r = ${g6(P.eps2)}   mu_r = ${g6(P.mu2)}   sigma = ${g6(P.sigma2)} S/m`);
    L.push(`    eps2c = ${cxTxt(S.eps2c.re, S.eps2c.im)}   n2 = ${cxTxt(S.n2.re, S.n2.im)}`);
    L.push(`    eta2 = ${cxTxt(S.eta2.re, S.eta2.im)} ohm   lambda2 = ${g6(S.lambda2)} m   alpha2 = ${cxTxt(S.att2, 0)} Np/m`);
  }
  if (!S.lossless1 || !S.lossless2) {
    L.push(`    loss tangents: tan d1 = ${g6(S.tan_delta1)}, tan d2 = ${g6(S.tan_delta2)}`);
    L.push(`    skin depths:   d1 = ${g6(S.skin1)} m, d2 = ${g6(S.skin2)} m`);
    L.push('    (a lossy medium has no exact Brewster angle and no total reflection)');
  }
  L.push(
    `k0 = ${g6(S.k0)}    k1 = ${cxTxt(S.k1.re, S.k1.im)}    k2 = ${
      Number.isFinite(S.k2.re) && Number.isFinite(S.k2.im) ? cxTxt(S.k2.re, S.k2.im) : 'Inf (PEC)'
    } rad/m`,
  );
  L.push('');

  L.push('=== GEOMETRY ===');
  L.push(`${pad('theta_i')}= ${g6(S.theta_i_deg)} deg`);
  L.push(`${pad('theta_r')}= ${g6(S.theta_r_deg)} deg (= theta_i)`);
  if (S.is_PEC) {
    L.push('theta_t            = no transmitted wave (PEC)');
  } else if (S.is_TIR) {
    L.push('theta_t            = evanescent (no real refraction angle)');
  } else if (!Number.isFinite(S.theta_t_deg)) {
    L.push(
      `theta_t            = complex (attenuated medium: sin(theta_t) = ${cxTxt(S.sin_t.re, S.sin_t.im)}, no real refraction angle)`,
    );
    L.push(
      `theta_t (const phase) = ${g6((Math.atan2(S.kx.re, S.kz2.re) * 180) / Math.PI)} deg (direction of the constant-phase planes)`,
    );
  } else {
    L.push(`${pad('theta_t')}= ${g6(S.theta_t_deg)} deg (Snell)`);
  }
  L.push(`kx = ${cxTxt(S.kx.re, S.kx.im)} rad/m  (k1 sin(theta_i) = k2 sin(theta_t))`);
  L.push(`kz1 = ${cxTxt(S.kz1.re, S.kz1.im)} rad/m`);
  L.push(
    `kz2 = ${
      Number.isFinite(S.kz2.re) && Number.isFinite(S.kz2.im)
        ? `${fixedSigned(S.kz2.re)} ${fixedSigned(S.kz2.im)}i rad/m`
        : 'not defined (PEC)'
    }`,
  );
  L.push('');

  L.push('=== COEFFICIENTS (E-field amplitude ratios) ===');
  L.push(`Gamma              = ${fixedSigned(S.Gamma.re)} ${fixedSigned(S.Gamma.im)}i`);
  L.push(`|Gamma|            = ${fixed(S.absGamma)}`);
  L.push(`phase(Gamma)       = ${phaseTxt(S.phaseGamma_deg)}`);
  L.push(`tau                = ${fixedSigned(S.tau.re)} ${fixedSigned(S.tau.im)}i`);
  L.push(`|tau|              = ${fixed(S.abstau)}`);
  L.push(`phase(tau)         = ${phaseTxt(S.phasetau_deg)}`);
  L.push(`R = |Gamma|^2      = ${fixed(S.R)}`);
  if (S.lossless1 && S.lossless2) {
    L.push(`T = |tau|^2 (eta1/eta2) Re(cos_t)/cos_i = ${fixed(S.T)}`);
  } else {
    L.push(`T = |tau|^2 Re(cos_t/eta2)/Re(cos_i/eta1) = ${fixed(S.T)}`);
  }
  L.push(`R + T              = ${fixed(S.RplusT, 12)}  (interface power balance)`);
  L.push(`theta_B (Brewster) = ${angTxt(S, S.theta_B_deg, 'TM only')}${S.theta_B_src !== 'none' ? `  [${S.theta_B_src}]` : ''}`);
  L.push(`theta_c (critical) = ${angTxt(S, S.theta_c_deg, 'does not exist')}`);
  L.push(`regime             = ${S.regime}`);
  if (S.is_TIR) {
    L.push(`alpha              = ${g6(S.alpha)} Np/m`);
    L.push(`delta = 1/alpha    = ${g6(S.delta)} m = ${fixed(S.delta / S.lambda0, 4)} lambda0`);
    L.push(`phase velocity along x = ${g6(S.vx)} m/s`);
  }
  if (S.is_PEC && W) {
    L.push(`|Js|               = ${g6(Math.abs(W.Js))} A/m`);
    if (Number.isFinite(W.rho_s)) {
      L.push(`rho_s              = ${g6(W.rho_s)} C/m^2`);
    } else {
      L.push('rho_s              = 0 (TE has no normal E at the surface)');
    }
  }
  L.push('');

  L.push('=== NUMBERS FROM THE STANDING WAVE ===');
  if (W) {
    L.push(`SWR                = ${swrTxt(W)}`);
    if (W.nodes.E.length > 0) {
      L.push(`first E nodes [m]  = ${firstFew(W.nodes.E, 4)}`);
    } else {
      L.push('first E nodes      = none (no reflected wave, or a lossy medium 1)');
    }
    if (W.antinodes.E.length > 0) {
      L.push(`first E antinodes  = ${firstFew(W.antinodes.E, 4)}`);
    } else {
      L.push('first E antinodes  = none (no reflected wave, or a lossy medium 1)');
    }
    L.push(`kz1 = ${cxTxt(W.kz1.re, W.kz1.im)} rad/m,  lambda1 = ${g6(W.lambda1)} m`);
  } else {
    L.push('(standing-wave data unavailable for these parameters)');
  }
  L.push('');

  L.push('=== COMPUTATIONAL PARAMETERS ===');
  L.push(`grid               = ${P.view.Nx} x ${P.view.Nz} points (x, z)`);
  L.push(`window             = ${g6(P.view.win_x)} x ${g6(P.view.win_z)} lambda0`);
  L.push(`phase step         = ${g6(P.view.dphi)} rad/frame at speed 1x`);
  L.push(
    `points per lambda1 = ${fixed(P.view.Nx / (P.view.win_x * Math.max(S.n1.re, 1e-12)), 1)} (x), ${fixed(
      P.view.Nz / (0.75 * P.view.win_z * Math.max(S.n1.re, 1e-12)),
      1,
    )} (z)`,
  );
  L.push('');
  L.push(`Lambda in medium 1: ${eng(S.lambda1, 'm')},  in medium 2: ${eng(S.lambda2, 'm')}.`);
  return L;
}
