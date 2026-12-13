/**
 * UI strings. English only: IDEA.md section 8 requires every user-visible text
 * and doc in the repository to be English, so there is no second locale here.
 * The directory mirrors the scaffold's src/i18n/ intent — a single dictionary
 * that every component reads instead of inline literals.
 */
export const S = {
  appTitle: 'EM Virtual Lab',
  appSubtitle: 'Plane-wave reflection and transmission at a planar interface (z = 0)',

  tabs: {
    animation: 'Field Animation',
    media: 'Media',
    standing: 'Standing Wave',
    sweep: 'Coefficients vs Angle',
    results: 'Results and Theory',
  },

  common: {
    play: 'Play',
    pause: 'Pause',
    reset: 'Reset to defaults',
    swap: 'Swap media 1 ⇄ 2',
    normalIncidence: 'Normal incidence',
    goBrewster: 'Go to Brewster',
    goCritical: 'Go to critical angle',
    preset: 'Preset …',
    phase: 'Phase φ',
    speed: 'Speed',
    error: 'The parameters were rejected — showing the last valid state',
  },

  controls: {
    mode: 'Medium 2 model',
    modeDielectric: 'Dielectric half-space',
    modePec: 'Perfect conductor (PEC)',
    pol: 'Polarization',
    polTE: 'Horizontal (TE, perpendicular)',
    polTM: 'Vertical (TM, parallel)',
    freq: 'Frequency f',
    freqUnit: 'Unit',
    theta: 'Incidence angle θi',
    presets: 'Presets',
    materials: 'Quick material (medium 2)',
  },

  media: {
    title1: 'Medium 1   (incident side, z < 0)',
    title2: 'Medium 2   (transmitted side, z > 0)',
    eps: 'ε_r',
    mu: 'μ_r',
    sigma: 'σ  [S/m]',
    hint: 'ε_r, μ_r in (0, 1e4];  σ in [0, 1e9] S/m.  σ > 0 makes a medium lossy; ε_r < 1 is accepted but is not a passive lossless dielectric.',
    pecNote: 'Medium 2 is a perfect conductor: η2 = 0, τ = 0, T = 0 and there is no field for z > 0. Its material fields are ignored.',
    derived1: 'Derived medium 1',
    derived2: 'Derived medium 2',
  },

  animation: {
    waves: 'Waves',
    incident: 'Incident',
    reflected: 'Reflected',
    transmitted: 'Transmitted',
    eMap: 'E map',
    hMap: 'H map',
    window: 'Window [λ0]',
    quiver: 'field vectors (quiver)',
    quiverTe: 'in-plane vectors are only drawn for TM; the TE field is along y.',
    clamped: 'extreme σ: the exponential was clamped to stay finite',
  },

  standing: {
    envelope: 'envelope',
    instantaneous: 'instantaneous',
    interface: 'interface (z = 0)',
    nodesAnalytic: 'nodes (analytic)',
    tableType: 'Type',
    tableZ: 'z [m]',
    tableZn: 'z / λ1',
    tableField: '|field| [SI]',
    notes: 'Notes',
    noNodes: 'none (no periodic standing wave in this regime)',
  },

  sweep: {
    plotMode: 'Curves',
    coef: '|Γ| and |τ|',
    power: 'R and T (power)',
    gamma: '|Γ|',
    phaseGamma: 'phase(Γ) [deg]',
    tau: '|τ|',
    phaseTau: 'phase(τ) [deg]',
    powerR: 'R (reflected power)',
    powerT: 'T (transmitted power)',
    atBrewster: 'θB',
    atCritical: 'θc',
    thetaAxis: 'θi [deg]',
  },

  results: {
    copy: 'Copy the report',
    copied: 'Copied',
    reportTitle: 'Numeric report',
    theoryTitle: 'Formulas used by the app',
  },

  status: {
    regime: 'regime',
    gamma: 'Γ',
    tau: 'τ',
    swr: 'SWR',
    invalid: 'invalid parameters',
  },

  regimes: {
    normal: 'normal incidence',
    oblique: 'oblique',
    TIR: 'total internal reflection',
    lossy: 'lossy medium',
    PEC: 'perfect conductor',
  },

  errors: {
    fallback: 'Parameters rejected.',
  },

  /** Component menus, keyed by the cache component name. */
  comps: {
    x: 'x',
    y: 'y',
    z: 'z',
    mag: 'magnitude',
  } as Record<'x' | 'y' | 'z' | 'mag', string>,

  compLabel: {
    Ex: 'E_x',
    Ey: 'E_y',
    Ez: 'E_z',
    Hx: 'H_x',
    Hy: 'H_y',
    Hz: 'H_z',
    Emag: '|E|',
    Hmag: '|H|',
  } as Record<string, string>,

  /** Preset names, copied from the MATLAB app's presetNames list. */
  presets: {
    p1: 'air → glass, normal incidence',
    p2: 'air → glass, 45° , horizontal (TE)',
    p3: 'air → glass, Brewster angle, vertical (TM)',
    p4: 'glass → air, 60° , total reflection',
    p5: 'PEC, normal incidence',
    p6: 'PEC, 45° , horizontal (TE)',
    p7: 'PEC, 45° , vertical (TM)',
    p8: 'air → lossy FR-4 (σ = 0.02 S/m)',
    p9: 'air → sea water (ε_r = 81, σ = 4 S/m)',
    p10: 'air → magnetic medium (μ_r = 4, TE Brewster)',
  } as Record<string, string>,

  /** Quick materials (MATERIALS in src/core/materials.ts). */
  materials: {
    air: 'Air',
    glass: 'Glass (ε_r = 2.25)',
    teflon: 'Teflon (ε_r = 2.1)',
    water: 'Water (ε_r = 81)',
    fr4: 'FR-4 (ε_r = 4.4, σ = 0.02 S/m)',
    seawater: 'Sea water (ε_r = 81, σ = 4 S/m)',
    ferrite: 'Ferrite (ε_r = 12, μ_r = 4)',
  } as Record<string, string>,
} as const;
