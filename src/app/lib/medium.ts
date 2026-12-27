/**
 * Sampling contract for a 1D guiding structure.
 *
 * Plots and readouts depend on this interface, not on a particular line model.
 * A later multi-section line, or a line with impedance steps, can implement
 * the same sampler without changing the canvas components.
 */

export interface FieldPhasors {
  incidentV: ComplexPhasor;
  reflectedV: ComplexPhasor;
  totalV: ComplexPhasor;
  incidentI: ComplexPhasor;
  reflectedI: ComplexPhasor;
  totalI: ComplexPhasor;
}

export interface ComplexPhasor {
  re: number;
  im: number;
}

export interface FieldSample {
  incidentV: number;
  reflectedV: number;
  totalV: number;
  incidentI: number;
  reflectedI: number;
  totalI: number;
  /** Instantaneous power v · i at this point. */
  power: number;
}

export interface EnvelopeSample {
  voltage: number;
  current: number;
}

export interface TransmissionMedium {
  readonly length: number;
  phasors(x: number): FieldPhasors;
  sample(x: number, t: number): FieldSample;
  envelope(x: number): EnvelopeSample;
  /** Time-average power. Independent of x on a lossless line. */
  averagePower(): number;
}
