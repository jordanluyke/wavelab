/**
 * Compound circuit of two successive sections, after Steinmetz.
 *
 * First section Z₁ from the source to the transition point, second section Z₂
 * from the transition point to the load. At the transition point the current
 * and voltage are the same in both sections. The maximum voltage and current
 * of the two sections differ, so the phase angles differ there.
 *
 * Transformation ratio:
 *   n = √(Z₂ / Z₁)
 *   e₂ / e₁ = n
 *   i₂ / i₁ = 1 / n
 *
 * Steinmetz equations (9)–(11), with e′ and i′ the transition-point values:
 *   e′ / e₁ = cos γ₁,   i′ / i₁ = cos δ₁
 *   e′ / e₂ = cos γ₂,   i′ / i₂ = cos δ₂
 *   cos γ₂ / cos γ₁ = e₁ / e₂ = √(Z₁ / Z₂)
 *   cos δ₂ / cos δ₁ = i₁ / i₂ = √(Z₂ / Z₁)
 *   cos γ₁ cos δ₁ = cos γ₂ cos δ₂
 *
 * The change of voltage and current by the transformation ratio is also a
 * partial reflection. The second-section input impedance sets
 *
 *   Γ₂ = Γ_L e^{+j 2 k L₂}
 *   Z_in2 = Z₂ (1 + Γ₂) / (1 − Γ₂)
 *   Γ_t = (Z_in2 − Z₁) / (Z_in2 + Z₁)
 *
 * The source launches a forward voltage wave of amplitude A into Z₁.
 * Phasor convention: instantaneous = Re{ phasor · e^{-jωt} }.
 */

import {
  add,
  complex,
  div,
  expj,
  instantaneous,
  mag,
  mul,
  scale,
  sub,
  type Complex,
} from '@/app/lib/complex';
import type {
  EnvelopeSample,
  FieldPhasors,
  FieldSample,
  TransmissionMedium,
} from '@/app/lib/medium';
import { gammaOf, omegaOf, waveNumberOf, type LineParams } from '@/app/lib/waves';

export type LineTopology = 'uniform' | 'two-section';

export interface MediumParams extends LineParams {
  topology: LineTopology;
  /** Characteristic impedance of the second section. Z₁ is `z0`. */
  z2: number;
  /** Transition-point location, 0 < transitionX < length. */
  transitionX: number;
}

export interface TransitionState {
  gamma: Complex;
  gammaMag: number;
  inputImpedance: Complex;
  voltage: Complex;
  current: Complex;
}

export interface SteinmetzWaves {
  /** Transition-point voltage and current, the same in both sections. */
  ePrime: number;
  iPrime: number;
  /** Maximum voltage and current of the first section. */
  e1: number;
  i1: number;
  /** Maximum voltage and current of the second section. */
  e2: number;
  i2: number;
  gamma1: number;
  delta1: number;
  gamma2: number;
  delta2: number;
  transformationRatio: number;
}

const OPEN_DENOM = 1e-10;
const SHORT_MAG = 1e-12;

export function impedanceRatioOf(params: MediumParams): number {
  return params.z2 / params.z0;
}

/** Steinmetz transformation ratio √(Z₂ / Z₁). */
export function transformationRatioOf(params: MediumParams): number {
  return Math.sqrt(impedanceRatioOf(params));
}

export function secondSectionLengthOf(params: MediumParams): number {
  return params.length - params.transitionX;
}

/** Z = Z₀ (1 + Γ) / (1 − Γ). Infinite when Γ = 1. */
export function impedanceFromGamma(gamma: Complex, z0: number): Complex {
  const denom = sub(complex(1), gamma);
  if (mag(denom) < OPEN_DENOM) {
    return { re: Number.POSITIVE_INFINITY, im: 0 };
  }
  return scale(div(add(complex(1), gamma), denom), z0);
}

/** Γ = (Z − Z₀) / (Z + Z₀). Open → 1, short → −1. */
export function gammaFromImpedance(z: Complex, z0: number): Complex {
  if (!Number.isFinite(z.re) || !Number.isFinite(z.im) || mag(z) > 1e12 * Math.max(z0, 1e-12)) {
    return complex(1);
  }
  if (mag(z) < SHORT_MAG * Math.max(z0, 1e-12)) {
    return complex(-1);
  }
  const z0c = complex(z0);
  return div(sub(z, z0c), add(z, z0c));
}

/**
 * Γ at a point `distance` toward the source from the load.
 * The e^{-jωt} convention makes the round-trip factor e^{+j 2 k d}.
 */
export function propagateGamma(gammaLoad: Complex, k: number, distance: number): Complex {
  return mul(gammaLoad, expj(2 * k * distance));
}

export function transitionGammaOf(params: MediumParams): Complex {
  return transitionStateOf(params).gamma;
}

export function transitionStateOf(params: MediumParams): TransitionState {
  return new CompoundLine(params).transition;
}

/**
 * Steady-state compound line. Implements TransmissionMedium so the plots can
 * sample the first and second sections.
 */
export class CompoundLine implements TransmissionMedium {
  readonly length: number;
  readonly transitionX: number;
  readonly transition: TransitionState;

  private readonly k: number;
  private readonly omega: number;
  private readonly z1: number;
  private readonly z2: number;
  private readonly v1PlusT: Complex;
  private readonly v1MinusT: Complex;
  private readonly v2PlusT: Complex;
  private readonly v2MinusT: Complex;
  private readonly sourceGammaMag: number;
  private readonly power: number;

  constructor(readonly params: MediumParams) {
    this.length = params.length;
    this.transitionX = clampTransition(params.transitionX, params.length);
    this.k = waveNumberOf(params);
    this.omega = omegaOf(params);
    this.z1 = params.z0;
    this.z2 = params.z2;

    const secondLength = this.length - this.transitionX;
    const gammaLoad = gammaOf(params);
    const gammaAtTransitionOnZ2 = propagateGamma(gammaLoad, this.k, secondLength);
    const inputImpedance = impedanceFromGamma(gammaAtTransitionOnZ2, this.z2);
    const gamma = gammaFromImpedance(inputImpedance, this.z1);

    this.v1PlusT = scale(expj(this.k * this.transitionX), params.amplitude);
    this.v1MinusT = mul(gamma, this.v1PlusT);
    const voltage = add(this.v1PlusT, this.v1MinusT);
    const current = scale(sub(this.v1PlusT, this.v1MinusT), 1 / this.z1);
    this.transition = {
      gamma,
      gammaMag: mag(gamma),
      inputImpedance,
      voltage,
      current,
    };

    const z2Current = scale(current, this.z2);
    this.v2PlusT = scale(add(voltage, z2Current), 0.5);
    this.v2MinusT = scale(sub(voltage, z2Current), 0.5);
    this.sourceGammaMag = this.transition.gammaMag;
    this.power =
      ((params.amplitude * params.amplitude) / (2 * this.z1)) * (1 - this.sourceGammaMag ** 2);
  }

  phasors(x: number): FieldPhasors {
    const position = clamp(x, 0, this.length);
    if (position <= this.transitionX) return this.section1Phasors(position);
    return this.section2Phasors(position);
  }

  sample(x: number, t: number): FieldSample {
    const p = this.phasors(x);
    const incidentV = instantaneous(p.incidentV, this.omega, t);
    const reflectedV = instantaneous(p.reflectedV, this.omega, t);
    const incidentI = instantaneous(p.incidentI, this.omega, t);
    const reflectedI = instantaneous(p.reflectedI, this.omega, t);
    const totalV = incidentV + reflectedV;
    const totalI = incidentI + reflectedI;
    return {
      incidentV,
      reflectedV,
      totalV,
      incidentI,
      reflectedI,
      totalI,
      power: totalV * totalI,
    };
  }

  envelope(x: number): EnvelopeSample {
    const p = this.phasors(x);
    return { voltage: mag(p.totalV), current: mag(p.totalI) };
  }

  averagePower(): number {
    return this.power;
  }

  sourceReflectionMag(): number {
    return this.sourceGammaMag;
  }

  /** Second-section phasors at the transition point, for continuity checks. */
  secondSectionPhasorsAtTransition(): FieldPhasors {
    return this.section2Phasors(this.transitionX);
  }

  /** Peak |V| in the second section, divided by the source amplitude. */
  voltageRise(samples = 240): number {
    const amplitude = Math.max(this.params.amplitude, 1e-12);
    return this.sectionMaxima(this.transitionX, this.length, samples).voltage / amplitude;
  }

  /**
   * Steinmetz maxima and transition-point phase angles.
   * e and i are the section maxima; e′ and i′ are the shared transition values.
   */
  steinmetzWaves(samples = 240): SteinmetzWaves {
    const first = this.sectionMaxima(0, this.transitionX, samples);
    const second = this.sectionMaxima(this.transitionX, this.length, samples);
    const ePrime = mag(this.transition.voltage);
    const iPrime = mag(this.transition.current);
    return {
      ePrime,
      iPrime,
      e1: first.voltage,
      i1: first.current,
      e2: second.voltage,
      i2: second.current,
      gamma1: phaseAngle(ePrime, first.voltage),
      delta1: phaseAngle(iPrime, first.current),
      gamma2: phaseAngle(ePrime, second.voltage),
      delta2: phaseAngle(iPrime, second.current),
      transformationRatio: transformationRatioOf(this.params),
    };
  }

  private sectionMaxima(
    from: number,
    to: number,
    samples: number,
  ): { voltage: number; current: number } {
    let voltage = 0;
    let current = 0;
    const span = Math.max(to - from, 0);
    for (let i = 0; i <= samples; i++) {
      const envelope = this.envelope(from + (span * i) / samples);
      if (envelope.voltage > voltage) voltage = envelope.voltage;
      if (envelope.current > current) current = envelope.current;
    }
    return { voltage, current };
  }

  private section1Phasors(x: number): FieldPhasors {
    const incidentV = scale(expj(this.k * x), this.params.amplitude);
    const reflectedV = mul(this.v1MinusT, expj(-this.k * (x - this.transitionX)));
    return packPhasors(incidentV, reflectedV, this.z1);
  }

  private section2Phasors(x: number): FieldPhasors {
    const dx = x - this.transitionX;
    const incidentV = mul(this.v2PlusT, expj(this.k * dx));
    const reflectedV = mul(this.v2MinusT, expj(-this.k * dx));
    return packPhasors(incidentV, reflectedV, this.z2);
  }
}

export function createCompoundLine(params: MediumParams): CompoundLine {
  return new CompoundLine(params);
}

function phaseAngle(transitionValue: number, maximum: number): number {
  if (maximum <= 1e-12) return 0;
  const cosine = Math.min(1, Math.max(-1, transitionValue / maximum));
  return Math.acos(cosine);
}

function packPhasors(incidentV: Complex, reflectedV: Complex, z0: number): FieldPhasors {
  const incidentI = scale(incidentV, 1 / z0);
  const reflectedI = scale(reflectedV, -1 / z0);
  return {
    incidentV,
    reflectedV,
    totalV: add(incidentV, reflectedV),
    incidentI,
    reflectedI,
    totalI: add(incidentI, reflectedI),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampTransition(transitionX: number, length: number): number {
  const margin = Math.max(length * 1e-6, 1e-9);
  return clamp(transitionX, margin, length - margin);
}
