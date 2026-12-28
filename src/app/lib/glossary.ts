/** Short definitions for terms that show up in the lab UI. */

export const GLOSSARY = {
  transmissionLine:
    'A path that carries voltage and current waves from a source to a load. This lab draws it as a line from x = 0 to x = L.',
  incident: 'The wave launched by the source, traveling toward the load.',
  reflected: 'The wave that bounces off the load and travels back toward the source.',
  total:
    'Incident plus reflected. This is the voltage or current you would actually measure on the line.',
  gamma:
    'Gamma, Γ, is the reflection coefficient: the fraction of the incident wave that the load sends back, including any phase shift.',
  gammaMag:
    'The magnitude of gamma, |Γ|, is how much of the wave reflects, from 0 to 1. Zero means nothing comes back. One means the whole wave comes back.',
  gammaPhase:
    'Gamma phase is the timing shift of the reflected wave at the load. 0° behaves like an open circuit; 180° behaves like a short.',
  vswr: 'Voltage standing wave ratio, (1 + |Γ|) / (1 − |Γ|). A value of 1 means a matched load. Larger values mean a stronger standing-wave pattern.',
  load: 'The termination at the far end of the line. Its impedance Z, set by Γ, is how much voltage it takes for a given current.',
  impedance:
    'Z is impedance: how much voltage a wave needs for a given current. A larger Z means more voltage for the same current. On this line, Z₀, Z₁, and Z₂ are the characteristic impedances of the line or of each section.',
  z0: 'Z₀ is the characteristic impedance of a uniform line: the voltage-to-current ratio of a wave traveling one way. Current is drawn as I·Z₀, or as I·Z₁ on a two-section line, so it shares a scale with voltage.',
  averagePower:
    'Time-average power flowing toward the load. It is positive for traveling and hybrid waves, and zero for a pure standing wave.',
  viPhase:
    'Phase difference between voltage and current at the probe. About 0° for a traveling wave, and about 90° for a standing wave.',
  node: 'A place where the voltage swing is smallest. On a pure standing wave, a voltage node stays at zero.',
  antinode: 'A place where the voltage swing is largest.',
  probe: 'The movable sample point used for the waveform plot and the V–I portrait.',
  wavelength:
    'The line length measured in wavelengths. 0.25 λ is a quarter-wave line, N-A for voltage on an open load. 0.50 λ is a half-wave line, A-N-A.',
  frequency:
    'How many cycles the source completes each second, in hertz. A higher frequency makes the wave oscillate faster.',
  traveling:
    'A matched load, |Γ| = 0. The pattern moves steadily toward the load, and V and I stay in phase.',
  standing:
    'A lossless load, |Γ| = 1. Nodes and antinodes stay put, V and I are 90° apart, and no net power flows.',
  hybrid:
    'Partial reflection, 0 < |Γ| < 1. The pattern still drifts, but the contrast is weaker than a pure traveling wave.',
  matched:
    'The load impedance Z equals the line impedance Z₀, so the wave sees no change at the load. Γ = 0 and nothing reflects.',
  quadrature: 'Two waves that are 90° out of phase: one peaks when the other is zero.',
  instantaneousPower:
    'v · i at each point and moment. It can swing positive and negative. Its average is the net power.',
  phasePortrait:
    'Voltage versus current at the probe, with equal scale on both axes. A traveling wave draws a straight line. A standing wave draws a circle or ellipse, or a vertical or horizontal line at a node.',
  regime: 'Which pattern the line is showing: traveling, standing, or hybrid.',
  probePosition: 'Probe location as a fraction of the line length. 0 is the source; 1 is the load.',
  twoSection:
    'A compound line of two successive sections. Each section can have its own characteristic impedance Z, the voltage-to-current ratio of a wave on that section.',
  firstSection:
    'The first section, from the source to the transition point. Its characteristic impedance is Z₁: the voltage-to-current ratio of a wave on that section.',
  secondSection:
    'The second section, from the transition point to the load. Its characteristic impedance is Z₂. A quarter-wave open second section puts a voltage node at the transition point.',
  transitionPoint:
    'The boundary between two successive sections. Voltage and current are the same on both sides, but a wave can partially reflect if the section impedances Z₁ and Z₂ differ.',
  impedanceRatio:
    'Z₂/Z₁ compares the two sections. Z is impedance: how much voltage a wave needs for a given current. Z₁ is the first section and Z₂ is the second. A ratio of 1 is a uniform line. A larger ratio raises the second-section voltage and strengthens the reflection at the transition point.',
  transformationRatio:
    'Steinmetz’s transformation ratio, √(Z₂ / Z₁). Z is impedance, the voltage-to-current ratio of a wave. For two sections that carry the same power, maximum voltage scales by that ratio and maximum current by the reciprocal. On this driven line, reflection and the second-section length also set the observed peaks.',
  voltageRise:
    'Peak second-section voltage divided by the source amplitude. It grows as the impedance ratio Z₂ / Z₁ grows.',
  z1: 'Z₁ is the characteristic impedance of the first section: how much voltage that section carries for a given current. This lab holds Z₁ at 1.',
  z2: 'Z₂ is the characteristic impedance of the second section: how much voltage that section carries for a given current. This lab sets it from Z₂ / Z₁, with Z₁ held at 1.',
  transitionGamma:
    'Gamma, Γₜ, is the reflection coefficient at the transition point, looking into the second section. It is zero only when that section’s impedance looks like Z₁.',
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;
