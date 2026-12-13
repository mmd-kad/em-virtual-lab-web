/**
 * Quick materials — port of materialData/materialNames in gui/EM_VirtualLab.m.
 * Values are (eps_r, mu_r, sigma [S/m]).
 */
export interface Material {
  id: string;
  eps: number;
  mu: number;
  sigma: number;
}

export const MATERIALS: Material[] = [
  { id: 'air', eps: 1, mu: 1, sigma: 0 },
  { id: 'glass', eps: 2.25, mu: 1, sigma: 0 },
  { id: 'teflon', eps: 2.1, mu: 1, sigma: 0 },
  { id: 'water', eps: 81, mu: 1, sigma: 0 },
  { id: 'fr4', eps: 4.4, mu: 1, sigma: 0.02 },
  { id: 'seawater', eps: 81, mu: 1, sigma: 4 },
  { id: 'ferrite', eps: 12, mu: 4, sigma: 0 },
];