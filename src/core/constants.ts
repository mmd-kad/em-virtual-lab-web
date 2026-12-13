/**
 * Physical constants (SI) — port of core/em_constants.m.
 * Single definition point; eps0 and eta0 are DERIVED, never typed twice.
 */
export interface Constants {
  /** Speed of light in vacuum [m/s], exact by SI definition. */
  readonly c: number;
  /** Vacuum permeability [H/m]. */
  readonly mu0: number;
  /** Vacuum permittivity [F/m], derived from mu0 and c. */
  readonly eps0: number;
  /** Intrinsic impedance of free space [ohm], derived from mu0 and c. */
  readonly eta0: number;
}

const c = 299792458;
const mu0 = 4e-7 * Math.PI;

export const CONSTANTS: Constants = {
  c,
  mu0,
  eps0: 1 / (mu0 * c * c),
  eta0: mu0 * c,
};