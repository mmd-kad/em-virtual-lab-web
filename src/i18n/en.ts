/**
 * UI strings. English only: IDEA.md section 8 requires every user-visible text
 * and doc in the repository to be English, so there is no second locale here.
 *
 * Notation (plan §3 item 7): symbol strings carry the `_{x}` markup understood
 * by <Rich> (DOM, real <sub>) and by the canvas renderer (src/render/rich.ts).
 * `E_y`, `λ0`, `ε_r` must never appear as display text.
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

  /** Short labels used below 720px so the strip does not have to scroll far. */
  tabsShort: {
    animation: 'Animation',
    media: 'Media',
    standing: 'Standing',
    sweep: 'Sweep',
    results: 'Results',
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
    phase: 'φ',
    phaseReset: '⟲ φ = 0',
    speed: 'Speed',
    error: 'The parameters were rejected — showing the last valid state',
    /** Reasons shown under the angle shortcuts while a button is disabled (item 5). */
    noBrewster: 'No Brewster angle for this configuration (needs a lossless TM or magnetic case).',
    noCritical: 'No critical angle here (needs a lossless pair with n₁ > n₂).',
    pecNotApplicable: 'Not applicable for a perfect conductor.',
  },

  /** Group titles of the control column (Phase 1 §4.1). */
  groups: {
    source: 'Source',
    incidence: 'Incidence',
    presets: 'Presets',
    media: 'Medium 2',
    openMedia: 'Edit medium 1 / 2 (ε, μ, σ)',
  },

  /** The transport bar that lives under/over the canvases (§4.2). */
  transport: {
    play: 'Play',
    pause: 'Pause',
    resetPhase: 'φ = 0',
    speed: 'Speed',
    fullscreen: 'Full screen',
    exitFullscreen: 'Exit full screen',
    keys: 'Space: play/pause · ← →: phase ±5° · R: reset φ',
    custom: 'Custom',
  },

  /** Live side panel (≥1280px) */
  live: {
    title: 'Live values',
    swr: 'SWR',
    thetaB: 'θ_{B}',
    thetaC: 'θ_{c}',
    thetaT: 'θ_{t}',
    n: 'n',
    eta: 'η [Ω]',
    lambda: 'λ',
    alpha: 'α [Np/m]',
    medium1: 'Medium 1',
    medium2: 'Medium 2',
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
    theta: 'Incidence angle θ_{i}',
    thetaShort: 'θ_{i}',
    presets: 'Presets',
    materials: 'Quick material (medium 2)',
  },

  media: {
    title1: 'Medium 1   (incident side, z < 0)',
    title2: 'Medium 2   (transmitted side, z > 0)',
    eps: 'ε_{r}',
    mu: 'μ_{r}',
    sigma: 'σ  [S/m]',
    hint: 'ε_{r}, μ_{r} in (0, 1e4];  σ in [0, 1e9] S/m.  σ > 0 makes a medium lossy; ε_{r} < 1 is accepted but is not a passive lossless dielectric.',
    pecNote: 'Medium 2 is a perfect conductor: η_{2} = 0, τ = 0, T = 0 and there is no field for z > 0. Its material fields are ignored.',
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
    window: 'Window [λ_{0}]',
    quiver: 'field vectors (quiver)',
    quiverTe: 'in-plane vectors are only drawn for TM; the TE field is along y.',
    clamped: 'extreme σ: the exponential was clamped to stay finite',
    /** Map-title suffixes when only some of the three waves are drawn (item 18 groundwork). */
    incidentOnly: 'incident only',
    reflectedOnly: 'reflected only',
    transmittedOnly: 'transmitted only',
    totals: 'total field',
  },

  standing: {
    envelope: 'envelope',
    instantaneous: 'instantaneous',
    interface: 'interface (z = 0)',
    nodesAnalytic: 'nodes (analytic)',
    tableType: 'Type',
    tableZ: 'z [m]',
    tableZn: 'z / λ_{1}',
    tableField: '|field| [SI]',
    notes: 'Notes',
    noNodes: 'none (no periodic standing wave in this regime)',
    /** Row names flip with |Γ| (item 10). */
    nodeE: 'E node',
    antinodeE: 'E antinode',
    nodeH: 'H node',
    minE: 'E minimum',
    maxE: 'E maximum',
    minH: 'H minimum',
    partial: 'For |Γ| < 1 the minima are not zero — this is a partial standing wave.',
    transmitted: 'transmitted |E|',
    transmittedH: 'transmitted |H|',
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
    atBrewster: 'θ_{B}',
    atCritical: 'θ_{c}',
    thetaAxis: 'θ_{i} [deg]',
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
    freq: 'f',
    lambda0: 'λ_{0}',
    thetaI: 'θ_{i}',
    thetaT: 'θ_{t}',
    maxE: 'max |E|',
    maxH: 'max |H|',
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
    Ex: 'E_{x}',
    Ey: 'E_{y}',
    Ez: 'E_{z}',
    Hx: 'H_{x}',
    Hy: 'H_{y}',
    Hz: 'H_{z}',
    Emag: '|E|',
    Hmag: '|H|',
  } as Record<string, string>,

  /** Chip labels for the preset picker: short name + one-line tag (§4.4). */
  presetChips: {
    p1: { name: 'Air → Glass', tag: 'normal incidence' },
    p2: { name: 'Air → Glass', tag: '45° · TE' },
    p3: { name: 'Air → Glass', tag: 'Brewster · TM' },
    p4: { name: 'Glass → Air', tag: '60° · total reflection' },
    p5: { name: 'PEC', tag: 'normal incidence' },
    p6: { name: 'PEC', tag: '45° · TE' },
    p7: { name: 'PEC', tag: '45° · TM' },
    p8: { name: 'Air → FR-4', tag: 'lossy · σ = 0.02 S/m' },
    p9: { name: 'Air → Sea water', tag: 'lossy · ε_{r} = 81' },
    p10: { name: 'Air → Ferrite', tag: 'magnetic · μ_{r} = 4' },
  } as Record<string, { name: string; tag: string }>,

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
    p9: 'air → sea water (ε_{r} = 81, σ = 4 S/m)',
    p10: 'air → magnetic medium (μ_{r} = 4, TE Brewster)',
  } as Record<string, string>,

  /** Quick materials (MATERIALS in src/core/materials.ts). */
  materials: {
    air: 'Air',
    glass: 'Glass (ε_{r} = 2.25)',
    teflon: 'Teflon (ε_{r} = 2.1)',
    water: 'Water (ε_{r} = 81)',
    fr4: 'FR-4 (ε_{r} = 4.4, σ = 0.02 S/m)',
    seawater: 'Sea water (ε_{r} = 81, σ = 4 S/m)',
    ferrite: 'Ferrite (ε_{r} = 12, μ_{r} = 4)',
  } as Record<string, string>,
} as const;
