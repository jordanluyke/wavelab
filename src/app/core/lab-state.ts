import { Service, computed, signal } from '@angular/core';
import {
  LINE_LENGTH,
  Z0,
  createLine,
  defaultParams,
  describeRegime,
  formatImpedance,
  formatPhaseDeg,
  metricsFor,
  netPowerLabel,
  peakField,
  voltageMarkers,
  type TraceVisibility,
  type WaveMode,
} from '@/app/lib/waves';
import {
  CompoundLine,
  createCompoundLine,
  type LineTopology,
  type MediumParams,
} from '@/app/lib/compound-line';

const DEFAULTS = defaultParams();
/** Two-wavelength line: L = 2 λ. */
const DEFAULT_WAVES_ON_LINE = 2;
const DEFAULT_FREQUENCY_HZ = 0.5;
/** Hybrid |Γ| on first visit and after Reset. */
const DEFAULT_HYBRID_GAMMA_MAG = 0.5;
const DEFAULT_IMPEDANCE_RATIO = 4;
const DEFAULT_SECOND_SECTION_WAVES = 0.25;
const MIN_SECTION_WAVES = 0.25;
const SECTION_STEP = 0.25;
const MIN_IMPEDANCE_RATIO = 0.5;
const MAX_IMPEDANCE_RATIO = 10;

/**
 * Interactive controls for the uniform line and the two-section view.
 * Physics stays in `lib/`; this service only stores UI state and derived readouts.
 */
@Service()
export class LabState {
  readonly topology = signal<LineTopology>('uniform');
  readonly mode = signal<WaveMode>('standing');
  /** Line length measured in wavelengths. 2 is a two-wavelength line. */
  readonly wavesOnLine = signal(DEFAULT_WAVES_ON_LINE);
  readonly frequency = signal(DEFAULT_FREQUENCY_HZ);
  readonly gammaMag = signal(DEFAULT_HYBRID_GAMMA_MAG);
  readonly gammaPhaseDeg = signal(0);
  readonly probeX = signal(LINE_LENGTH);
  readonly traces = signal<TraceVisibility>('voltage');
  readonly showIncident = signal(true);
  readonly showReflected = signal(true);
  readonly showTotal = signal(true);
  /** Z₂ / Z₁. 1 recovers a uniform line even in the two-section view. */
  readonly impedanceRatio = signal(DEFAULT_IMPEDANCE_RATIO);
  /** Second-section length in wavelengths. 0.25 λ is a quarter-wave second section. */
  readonly secondSectionWaves = signal(DEFAULT_SECOND_SECTION_WAVES);

  readonly twoSection = computed(() => this.topology() === 'two-section');

  readonly effectiveGammaMag = computed(() => {
    switch (this.mode()) {
      case 'traveling':
        return 0;
      case 'standing':
        return 1;
      case 'hybrid':
        return this.gammaMag();
    }
  });

  readonly secondSectionMax = computed(() =>
    Math.max(MIN_SECTION_WAVES, this.wavesOnLine() - MIN_SECTION_WAVES),
  );

  readonly secondSectionLength = computed(() =>
    Math.min(
      this.secondSectionMax(),
      Math.max(MIN_SECTION_WAVES, snapQuarter(this.secondSectionWaves())),
    ),
  );

  readonly params = computed((): MediumParams => {
    const frequency = this.frequency();
    const waves = this.wavesOnLine();
    const wavelength = LINE_LENGTH / waves;
    const second = this.twoSection() ? this.secondSectionLength() : 0;
    return {
      length: LINE_LENGTH,
      phaseVelocity: frequency * wavelength,
      frequency,
      amplitude: DEFAULTS.amplitude,
      gammaMag: this.effectiveGammaMag(),
      gammaPhase: (this.gammaPhaseDeg() * Math.PI) / 180,
      z0: Z0,
      topology: this.topology(),
      z2: this.twoSection() ? this.impedanceRatio() * Z0 : Z0,
      transitionX: this.twoSection() ? LINE_LENGTH * (1 - second / waves) : LINE_LENGTH,
    };
  });

  readonly line = computed(() => {
    const params = this.params();
    return params.topology === 'two-section' ? createCompoundLine(params) : createLine(params);
  });

  readonly loadZ0 = computed(() => (this.twoSection() ? this.params().z2 : Z0));
  readonly metrics = computed(() =>
    metricsFor(this.line(), this.params(), this.probeX(), this.loadZ0()),
  );
  readonly markers = computed(() =>
    voltageMarkers(
      this.line(),
      this.params().amplitude,
      800,
      this.twoSection() ? [this.params().transitionX] : [],
    ),
  );
  readonly peak = computed(() => peakField(this.line()));
  readonly sourceGammaMag = computed(() => {
    const line = this.line();
    return line instanceof CompoundLine ? line.sourceReflectionMag() : this.effectiveGammaMag();
  });
  readonly transitionGammaMag = computed(() => {
    const line = this.line();
    return line instanceof CompoundLine ? line.transition.gammaMag : 0;
  });
  readonly voltageRise = computed(() => {
    const line = this.line();
    if (line instanceof CompoundLine) return line.voltageRise();
    return this.peak().voltage / Math.max(this.params().amplitude, 1e-12);
  });
  readonly nodeLockedAtTransition = computed(() => {
    if (!this.twoSection()) return false;
    const peak = this.peak().voltage;
    const atTransition = this.line().envelope(this.params().transitionX).voltage;
    return atTransition < 0.12 * Math.max(peak, 1e-6);
  });
  readonly regimeLabel = computed(() => describeRegime(this.metrics().regime));
  readonly loadLabel = computed(() =>
    formatImpedance(this.metrics().loadImpedance, this.loadZ0(), this.twoSection() ? 'Z₂' : 'Z₀'),
  );
  readonly powerLabel = computed(() => netPowerLabel(this.sourceGammaMag()));
  readonly viPhaseLabel = computed(() => {
    const phase = this.metrics().viPhase;
    return phase === null ? '—' : formatPhaseDeg(phase);
  });
  readonly lineLengthLabel = computed(() => `${this.wavesOnLine().toFixed(2)} λ`);
  readonly frequencyLabel = computed(() => `${this.frequency().toFixed(1)} Hz`);
  readonly impedanceRatioLabel = computed(() => this.impedanceRatio().toFixed(1));
  readonly transformationRatioLabel = computed(() => Math.sqrt(this.impedanceRatio()).toFixed(2));
  readonly secondSectionLabel = computed(() => `${this.secondSectionLength().toFixed(2)} λ`);
  readonly z1Label = computed(() => Z0.toFixed(2));
  readonly z2Label = computed(() => (this.impedanceRatio() * Z0).toFixed(2));
  readonly transitionLabel = computed(() => (this.params().transitionX / LINE_LENGTH).toFixed(2));
  readonly voltageRiseLabel = computed(() => this.voltageRise().toFixed(2));
  readonly currentScaleLabel = computed(() => (this.twoSection() ? 'I·Z₁' : 'I·Z₀'));
  readonly vswrLabel = computed(() => {
    const vswr = this.metrics().vswr;
    return Number.isFinite(vswr) ? vswr.toFixed(2) : '∞';
  });

  setTopology(topology: LineTopology): void {
    this.topology.set(topology);
    if (topology !== 'two-section') return;
    this.secondSectionWaves.set(snapQuarter(this.secondSectionWaves()));
    if (this.wavesOnLine() < MIN_SECTION_WAVES * 2) {
      this.wavesOnLine.set(MIN_SECTION_WAVES * 2);
    }
  }

  setWavesOnLine(value: number): void {
    this.wavesOnLine.set(value);
  }

  setSecondSectionWaves(value: number): void {
    const maxSecond = this.secondSectionMax();
    this.secondSectionWaves.set(
      Math.min(maxSecond, Math.max(MIN_SECTION_WAVES, snapQuarter(value))),
    );
  }

  setMode(mode: WaveMode): void {
    this.mode.set(mode);
  }

  setImpedanceRatio(value: number): void {
    const clamped = Math.min(MAX_IMPEDANCE_RATIO, Math.max(MIN_IMPEDANCE_RATIO, value));
    this.impedanceRatio.set(Math.round(clamped * 10) / 10);
  }

  setProbeFromRatio(ratio: number): void {
    const clamped = Math.min(1, Math.max(0, ratio));
    this.probeX.set(clamped * LINE_LENGTH);
  }

  reset(): void {
    this.topology.set('uniform');
    this.mode.set('standing');
    this.wavesOnLine.set(DEFAULT_WAVES_ON_LINE);
    this.frequency.set(DEFAULT_FREQUENCY_HZ);
    this.gammaMag.set(DEFAULT_HYBRID_GAMMA_MAG);
    this.gammaPhaseDeg.set(0);
    this.probeX.set(LINE_LENGTH);
    this.traces.set('voltage');
    this.showIncident.set(true);
    this.showReflected.set(true);
    this.showTotal.set(true);
    this.impedanceRatio.set(DEFAULT_IMPEDANCE_RATIO);
    this.secondSectionWaves.set(DEFAULT_SECOND_SECTION_WAVES);
  }
}

function snapQuarter(value: number): number {
  return Math.round(value / SECTION_STEP) * SECTION_STEP;
}
