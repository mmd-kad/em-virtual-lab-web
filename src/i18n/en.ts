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
    loading: 'Loading…',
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

  /** Theme toggle labels (Phase 2 §5.2.1). */
  theme: {
    label: 'Theme',
    light: 'Light',
    system: 'Follow the system',
    dark: 'Dark',
  },

  /** Group titles of the control column (Phase 1 §4.1). */
  groups: {
    source: 'Source',
    incidence: 'Incidence',
    presets: 'Presets',
    media: 'Medium 2',
    openMedia: 'Edit medium 1 / 2 (*ε*, *μ*, *σ*)',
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
    customTag: 'edited by hand',
  },

  /** PWA prompts (B6). */
  pwa: {
    updateAvailable: 'New version available',
    reload: 'Reload',
    ready: 'Ready to work offline',
    dismiss: 'Dismiss',
    install: 'Install app',
  },

  /** Numeric field affordances (B2): steppers and inline validation. */
  fields: {
    invalid: 'Enter a valid number.',
    decrease: 'Decrease value',
    increase: 'Increase value',
  },

  /** Accessible names that carry units (A-01). */
  a11y: {
    mapLabel: '{field} map, {pol}, θi = {theta}°, {regime}, |Γ| = {gamma}',
    incidenceDegrees: 'Incidence angle in degrees',
    skip: 'Skip to simulation',
    liveSummary: 'θi = {theta}°, |Γ| = {gamma}, R = {r}',
    playingAnnounce: 'Playing',
    pausedAnnounce: 'Paused',
    tableRegion: 'Data table',
  },

  /** Help sheet (U2g): persistent ? button in the app bar, openable from any tab. */
  help: {
    button: 'Help',
    github: 'GitHub repository',
    source: 'Source code: github.com/mmd-kad/em-virtual-lab-web',
    title: 'Help',
    close: 'Close help',
    whatTitle: 'What this is',
    what: 'A plane wave from medium 1 strikes the flat interface at z = 0 and splits into a reflected and a transmitted wave. The maps show the total E and H fields of the three waves, and the strip above them reports the Fresnel coefficients Γ, τ, R, T and the standing-wave ratio. Change the materials, frequency, polarization and incidence angle to watch Brewster incidence, total internal reflection and lossy media at work.',
    featuresTitle: 'Features & shortcuts',
    features: [
      'Preset chips load classic cases: Brewster, total reflection, PEC, lossy FR-4, sea water.',
      'Space plays or pauses; ←/→ step the phase by 5°; R resets the phase to 0.',
      'The media tab edits ε, μ and σ of both half-spaces and lists the derived n, η, λ and α.',
      'Slide θᵢ, or jump straight there with Normal incidence, Go to Brewster and Go to critical angle.',
      'The header toggle switches the light, system and dark palettes for screen and plots alike.',
    ],
  },

  /** First-visit onboarding card (owner): three steps, dismissible, shown once. */
  start: {
    title: 'Start here',
    step1: 'Pick a preset in the controls (Air → Glass is a good start).',
    step2: 'Move the incidence angle θᵢ and watch Γ and θt react.',
    step3: 'Use Play/Pause and the phase slider to animate the waves in time.',
    dismiss: 'Got it',
  },

  /** Map probe card (C-08, B3). */
  probe: {
    title: 'Probe',
    x: 'x / λ₀',
    z: 'z / λ₀',
    e: 'E',
    h: 'H',
    phase: 'local phase',
    medium: 'Medium',
    close: 'Close probe',
  },

  /** Live side panel (≥1280px) */
  live: {
    title: 'Live values',
    swr: 'SWR',
    thetaB: '*θ*_{B}',
    thetaC: '*θ*_{c}',
    thetaT: '*θ*_{t}',
    n: '*n*',
    eta: '*η* [Ω]',
    lambda: '*λ*',
    alpha: '*α* [Np/m]',
    medium1: 'Medium 1',
    medium2: 'Medium 2',
  },

  controls: {
    mode: 'Medium 2 model',
    modeDielectric: 'Dielectric half-space',
    modePec: 'Perfect conductor (PEC)',
    pol: 'Polarization',
    polTeShort: 'TE',
    polTmShort: 'TM',
    polTE: 'Horizontal (TE, perpendicular)',
    polTM: 'Vertical (TM, parallel)',
    freq: 'Frequency *f*',
    freqUnit: 'Unit',
    theta: 'Incidence angle *θ*_{i}',
    thetaShort: '*θ*_{i}',
    presets: 'Presets',
    materials: 'Quick material (medium 2)',
  },

  media: {
    propagation: 'Propagation constants',
    title1: 'Medium 1   (incident side, z < 0)',
    title2: 'Medium 2   (transmitted side, z > 0)',
    eps: '*ε*_{r}',
    mu: '*μ*_{r}',
    sigma: '*σ*  [S/m]',
    hint: '*ε*_{r}, *μ*_{r} in (0, 1e4];  *σ* in [0, 1e9] S/m.  *σ* > 0 makes a medium lossy; *ε*_{r} < 1 is accepted but is not a passive lossless dielectric.',
    pecNote: 'Medium 2 is a perfect conductor: *η*_{2} = 0, *τ* = 0, *T* = 0 and there is no field for *z* > 0. Its material fields are ignored.',
    derived1: 'Derived medium 1',
    derived2: 'Derived medium 2',
  },

  animation: {
    advanced: 'Advanced',
    waves: 'Waves',
    incident: 'Incident',
    reflected: 'Reflected',
    transmitted: 'Transmitted',
    eMap: '*E* map',
    hMap: '*H* map',
    window: 'Window [*λ*_{0}]',
    quiver: 'field vectors (quiver)',
    quiverTe: 'in-plane vectors are only drawn for TM; the TE field is along *y*.',
    clamped: 'extreme *σ*: the exponential was clamped to stay finite',
    /** Map-title suffixes when only some of the three waves are drawn (item 18 groundwork). */
    incidentOnly: 'incident only',
    reflectedOnly: 'reflected only',
    transmittedOnly: 'transmitted only',
    totals: 'total field',
  },

  standing: {
    extrema: 'Extrema',
    nodeShort: 'node',
    antinodeShort: 'antinode',
    downloadPng: 'Download PNG',
    envelope: 'envelope',
    instantaneous: 'instantaneous',
    interface: 'interface (z = 0)',
    nodesAnalytic: 'nodes (analytic)',
    tableType: 'Type',
    tableZ: '*z* [m]',
    tableZn: '*z* / *λ*_{1}',
    tableField: '|field| [V/m]',
    /** H rows sit on the η₁|H| scale (V/m equivalent), like the H chart. */
    minHEta: '*η*_{1}|*H*| minimum',
    maxHEta: '*η*_{1}|*H*| maximum',
    nodeHEta: '*η*_{1}|*H*| node',
    antinodeHEta: '*η*_{1}|*H*| antinode',
    hScale: '*H* rows use the *η*_{1}|*H*| scale (V/m equivalent), as in the *H* chart.',
    showingFirst: 'showing the first {n} of {total} extrema in this window',
    numericFallback: 'numeric extrema: medium 1 is lossy, so there are no analytic node positions.',
    notes: 'Notes',
    noNodes: 'none (no periodic standing wave in this regime)',
    /** Row names flip with |Γ| (item 10). */
    nodeE: '*E* node',
    antinodeE: '*E* antinode',
    nodeH: '*H* node',
    minE: '*E* minimum',
    maxE: '*E* maximum',
    minH: '*H* minimum',
    partial: 'For |*Γ*| < 1 the minima are not zero — this is a partial standing wave.',
    transmitted: 'transmitted |*E*|',
    transmittedH: 'transmitted |*H*|',
  },

  sweep: {
    compare: 'Compare TE/TM',
    chartAbsGamma: '|Γ|',
    chartPhaseGamma: 'arg Γ',
    chartAbsTau: '|τ|',
    chartPhaseTau: 'arg τ',
    chartR: 'R',
    chartT: 'T',
    downloadPng: 'Download PNG',
    valuesAtTheta: 'Values at θi',
    plotMode: 'Curves',
    coef: '|Γ| and |τ|',
    power: '*R* and *T* (power)',
    gamma: '|*Γ*|',
    phaseGamma: 'phase(*Γ*) [deg]',
    tau: '|*τ*|',
    phaseTau: 'phase(*τ*) [deg]',
    powerR: '*R* (reflected power)',
    powerT: '*T* (transmitted power)',
    atBrewster: '*θ*_{B}',
    atCritical: '*θ*_{c}',
    thetaAxis: '*θ*_{i} [deg]',
  },

  results: {
    media: 'Media',
    geometry: 'Geometry',
    coefficients: 'Coefficients',
    power: 'Power',
    special: 'Special angles',
    standingGroup: 'Standing wave',
    pecSurface: 'PEC surface',
    csv: 'CSV',
    equation: 'Equation',
    quantity: 'Quantity',
    loading: 'Loading formulas…',
    formulasUnavailable: 'Formulas unavailable offline — reconnect to load them.',
    value: 'Value',
    copy: 'Copy the report',
    copied: 'Copied',
    reportTitle: 'Numeric report',
    theoryTitle: 'Formulas used by the app',
  },

  status: {
    evanescent: 'evanescent',
    regime: 'regime',
    gamma: '*Γ*',
    tau: '*τ*',
    swr: 'SWR',
    invalid: 'invalid parameters',
    freq: '*f*',
    lambda0: '*λ*_{0}',
    thetaI: '*θ*_{i}',
    thetaT: '*θ*_{t}',
    /** Shown instead of a bare `θt` when medium 2 is lossy (no real θt exists). */
    thetaTLossy: '*θ*_{t} (const. phase)',
    thetaTHint: 'refraction angle (Snell)',
    thetaTLossyHint:
      'lossy medium 2: sin θt is complex, so there is no real refraction angle — the value is the direction of the constant-phase planes, atan(Re kx / Re kz2)',
    maxE: 'max |*E*|',
    maxH: 'max |*H*|',
  },

  /** Result strip (B1a) */
  strip: {
    more: 'more',
    less: 'less',
  },

  /** Adaptive shell (B1a) */
  shell: {
    controls: 'Controls',
    openControls: 'Show controls',
    closeControls: 'Hide controls',
    snapPeek: 'Expand controls',
    snapHalf: 'Expand controls further',
    snapFull: 'Collapse controls',
    nav: 'Panels',
  },

  /** One-word regimes for the phone strip (the long form overflows 320px). */
  regimesShort: {
    normal: 'normal',
    oblique: 'oblique',
    TIR: 'TIR',
    lossy: 'lossy',
    PEC: 'PEC',
  } as Record<string, string>,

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

  /** Plain component names for <option>: Unicode has no subscript z, so the
   *  markup converter would leave a raw `E_z` in the menu. */
  compPlain: {
    Ex: 'Ex',
    Ey: 'Ey',
    Ez: 'Ez',
    Hx: 'Hx',
    Hy: 'Hy',
    Hz: 'Hz',
    Emag: '|E|',
    Hmag: '|H|',
  } as Record<string, string>,

  compLabel: {
    Ex: '*E*_{x}',
    Ey: '*E*_{y}',
    Ez: '*E*_{z}',
    Hx: '*H*_{x}',
    Hy: '*H*_{y}',
    Hz: '*H*_{z}',
    Emag: '|E|',
    Hmag: '|H|',
  } as Record<string, string>,

  /** Chip labels for the preset picker: short name + one-line tag (§4.4). */
  presetChips: {
    p1: { name: 'Air → Glass', tag: 'normal incidence', lesson: 'Partial reflection: *Γ* = (*η*_{2}−*η*_{1})/(*η*_{2}+*η*_{1}) = (*n*_{1}−*n*_{2})/(*n*_{1}+*n*_{2})' },
    p2: { name: 'Air → Glass', tag: '45° · TE', lesson: 'From 0° the reflected wave grows with θᵢ' },
    p3: { name: 'Air → Glass', tag: 'Brewster · TM', lesson: 'At Brewster angle the TM reflection vanishes' },
    p4: { name: 'Glass → Air', tag: '60° · total reflection', lesson: 'Above θc only an evanescent tail crosses' },
    p5: { name: 'PEC', tag: 'normal incidence', lesson: 'PEC reflects everything: Γ = −1' },
    p6: { name: 'PEC', tag: '45° · TE', lesson: 'PEC at 45°: standing wave, nothing transmits' },
    p7: { name: 'PEC', tag: '45° · TM', lesson: 'PEC at 45° TM: still total reflection' },
    p8: { name: 'Air → FR-4', tag: 'lossy · *σ* = 0.02 S/m', lesson: 'Lossy FR-4 absorbs and phase-shifts the wave' },
    p9: { name: 'Air → Sea water', tag: 'lossy · *ε*_{r} = 81', lesson: 'Sea water: high εr with strong absorption' },
    p10: { name: 'Air → Ferrite', tag: 'magnetic · *μ*_{r} = 4', lesson: 'Magnetic medium: *η*_{2} = √(*μ*_{r}/*ε*_{r})·*η*_{0} rises, TE Brewster appears' },
  } as Record<string, { name: string; tag: string; lesson: string }>,

  /** Preset names, copied from the MATLAB app's presetNames list. */
  presets: {
    p1: 'air → glass, normal incidence',
    p2: 'air → glass, 45° , horizontal (TE)',
    p3: 'air → glass, Brewster angle, vertical (TM)',
    p4: 'glass → air, 60° , total reflection',
    p5: 'PEC, normal incidence',
    p6: 'PEC, 45° , horizontal (TE)',
    p7: 'PEC, 45° , vertical (TM)',
    p8: 'air → lossy FR-4 (*σ* = 0.02 S/m)',
    p9: 'air → sea water (*ε*_{r} = 81, *σ* = 4 S/m)',
    p10: 'air → magnetic medium (*μ*_{r} = 4, TE Brewster)',
  } as Record<string, string>,

  /** Quick materials (MATERIALS in src/core/materials.ts). */
  materials: {
    air: 'Air',
    glass: 'Glass (*ε*_{r} = 2.25)',
    teflon: 'Teflon (*ε*_{r} = 2.1)',
    water: 'Water (*ε*_{r} = 81)',
    fr4: 'FR-4 (*ε*_{r} = 4.4, *σ* = 0.02 S/m)',
    seawater: 'Sea water (*ε*_{r} = 81, *σ* = 4 S/m)',
    ferrite: 'Ferrite (*ε*_{r} = 12, *μ*_{r} = 4)',
  } as Record<string, string>,
} as const;
