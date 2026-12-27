/**
 * Uniform lossless transmission line, source at x = 0 and load at x = L.
 *
 * Phasor convention: instantaneous value = Re{ phasor · e^{-jωt} }.
 * The incident voltage is A cos(kx − ωt), matching a right-going wave.
 *
 * Γ = |Γ| e^{jφ} is the load reflection coefficient. At the load,
 * V⁻ / V⁺ = Γ. The reflected wave therefore picks up the round-trip
 * phase 2kL when it is written at a general x:
 *
 *   V⁺(x) = A e^{jkx}
 *   V⁻(x) = |Γ| A e^{j(2kL − kx + φ)}
 *
 * Current on a transmission line reverses for the reflected wave:
 *   I⁺ = V⁺ / Z₀,   I⁻ = −V⁻ / Z₀
 *
 * That minus sign is why V and I are in phase on a matched line and
 * in quadrature on a purely standing wave.
 */

import {
  add,
  arg,
  complex,
  div,
  expj,
  instantaneous,
  mag,
  scale,
  sub,
  wrapAngle,
  type Complex,
} from '@/app/lib/complex';
import type {
  EnvelopeSample,
  FieldPhasors,
  FieldSample,
  TransmissionMedium,
} from '@/app/lib/medium';

export const LINE_LENGTH = 1;
export const PHASE_VELOCITY = 1;
export const Z0 = 1;

export type WaveMode = 'traveling' | 'standing' | 'hybrid';
export type TraceVisibility = 'voltage' | 'current' | 'both';

export interface LineParams {
  length: number;
  phaseVelocity: number;
  frequency: number;
  amplitude: number;
  gammaMag: number;
  /** Load reflection phase in radians. */
  gammaPhase: number;
  z0: number;
}

export interface LineMetrics {
  wavelength: number;
  waveNumber: number;
  omega: number;
  wavelengthsOnLine: number;
  vswr: number;
  loadImpedance: Complex;
  averagePower: number;
  /** Phase of V relative to I at the probe, in radians. Null at a node. */
  viPhase: number | null;
  regime: WaveMode;
}

export interface Marker {
  x: number;
  kind: 'node' | 'antinode';
}

const TWO_PI = 2 * Math.PI;
const FLAT_ENVELOPE = 1e-3;

export function wavelengthOf(params: LineParams): number {
  return params.phaseVelocity / params.frequency;
}

export function waveNumberOf(params: LineParams): number {
  return TWO_PI / wavelengthOf(params);
}

export function omegaOf(params: LineParams): number {
  return TWO_PI * params.frequency;
}

/**
 * Phase added to ωt when line length changes.
 * Traveling waves keep the source cycle point. Standing and hybrid waves
 * keep kL − ωt, so the load stays on the same point in its cycle.
 */
export function lengthChangePhaseShift(
  mode: WaveMode,
  previousWavesOnLine: number,
  nextWavesOnLine: number,
): number {
  if (mode === 'traveling') return 0;
  return TWO_PI * (nextWavesOnLine - previousWavesOnLine);
}

export function gammaOf(params: LineParams): Complex {
  return scale(expj(params.gammaPhase), params.gammaMag);
}

export function regimeOf(gammaMag: number): WaveMode {
  if (gammaMag < 0.02) return 'traveling';
  if (gammaMag > 0.98) return 'standing';
  return 'hybrid';
}

export function vswrOf(gammaMag: number): number {
  if (gammaMag >= 1) return Number.POSITIVE_INFINITY;
  return (1 + gammaMag) / (1 - gammaMag);
}

/** Z_L = Z₀ (1 + Γ) / (1 − Γ). */
export function loadImpedanceOf(params: LineParams): Complex {
  const gamma = gammaOf(params);
  const one = complex(1);
  return scale(div(add(one, gamma), sub(one, gamma)), params.z0);
}

export function averagePowerOf(params: LineParams): number {
  // P_avg = |V⁺|² / (2 Z₀) · (1 − |Γ|²) for a peak phasor amplitude A.
  return ((params.amplitude * params.amplitude) / (2 * params.z0)) * (1 - params.gammaMag ** 2);
}

/**
 * Uniform lossless line. Implements TransmissionMedium so a compound or
 * multi-section model can replace it later.
 */
export class UniformLine implements TransmissionMedium {
  readonly length: number;
  private readonly k: number;
  private readonly omega: number;
  private readonly amplitude: number;
  private readonly z0: number;
  private readonly gamma: Complex;
  private readonly roundTrip: number;

  constructor(readonly params: LineParams) {
    this.length = params.length;
    this.k = waveNumberOf(params);
    this.omega = omegaOf(params);
    this.amplitude = params.amplitude;
    this.z0 = params.z0;
    this.gamma = gammaOf(params);
    this.roundTrip = 2 * this.k * params.length;
  }

  phasors(x: number): FieldPhasors {
    const incidentV = scale(expj(this.k * x), this.amplitude);
    const reflectedV = scale(
      expj(this.roundTrip - this.k * x + this.params.gammaPhase),
      this.amplitude * this.params.gammaMag,
    );
    const incidentI = scale(incidentV, 1 / this.z0);
    const reflectedI = scale(reflectedV, -1 / this.z0);
    return {
      incidentV,
      reflectedV,
      totalV: add(incidentV, reflectedV),
      incidentI,
      reflectedI,
      totalI: add(incidentI, reflectedI),
    };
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
    return averagePowerOf(this.params);
  }

  /** Closed-form incident wave used by the problem statement, for tests. */
  incidentVoltage(x: number, t: number): number {
    return this.amplitude * Math.cos(this.k * x - this.omega * t);
  }
}

export function createLine(params: LineParams): UniformLine {
  return new UniformLine(params);
}

export function defaultParams(): LineParams {
  return {
    length: LINE_LENGTH,
    phaseVelocity: PHASE_VELOCITY,
    frequency: 0.25,
    amplitude: 1,
    gammaMag: 0.45,
    gammaPhase: 0,
    z0: Z0,
  };
}

export function metricsOf(params: LineParams, probeX: number): LineMetrics {
  return metricsFor(createLine(params), params, probeX);
}

export function metricsFor(
  line: TransmissionMedium,
  params: LineParams,
  probeX: number,
  loadZ0 = params.z0,
): LineMetrics {
  const field = line.phasors(probeX);
  const voltageMag = mag(field.totalV);
  const currentMag = mag(field.totalI);
  const nodeFloor = 1e-3 * Math.max(params.amplitude, 1e-6);
  return {
    wavelength: wavelengthOf(params),
    waveNumber: waveNumberOf(params),
    omega: omegaOf(params),
    wavelengthsOnLine: params.length / wavelengthOf(params),
    vswr: vswrOf(params.gammaMag),
    loadImpedance: loadImpedanceOf({ ...params, z0: loadZ0 }),
    averagePower: line.averagePower(),
    viPhase:
      voltageMag < nodeFloor || currentMag < nodeFloor
        ? null
        : wrapAngle(arg(field.totalV) - arg(field.totalI)),
    regime: regimeOf(params.gammaMag),
  };
}

export interface PeakField {
  voltage: number;
  current: number;
}

/** Peak envelope magnitudes along the line, used to scale plots. */
export function peakField(line: TransmissionMedium, samples = 400): PeakField {
  let voltage = 0;
  let current = 0;
  for (let i = 0; i <= samples; i++) {
    const envelope = line.envelope((line.length * i) / samples);
    if (envelope.voltage > voltage) voltage = envelope.voltage;
    if (envelope.current > current) current = envelope.current;
  }
  return { voltage, current };
}

/**
 * Peak |p| = |v i| over space and time.
 *
 * Instantaneous power at a point swings by |V||I|/2 around the local average,
 * so the largest |p| is |V||I|/2 + |P_avg|. Using peak |V| times peak |I|
 * overstates this on a standing wave, where those peaks sit at different places.
 */
export function peakInstantaneousPower(line: TransmissionMedium, samples = 400): number {
  const avg = Math.abs(line.averagePower());
  let peak = 0;
  for (let i = 0; i <= samples; i++) {
    const envelope = line.envelope((line.length * i) / samples);
    const local = (envelope.voltage * envelope.current) / 2 + avg;
    if (local > peak) peak = local;
  }
  return peak;
}

/**
 * Voltage nodes and antinodes from the standing-wave envelope.
 * A flat traveling-wave envelope returns no markers.
 */
export function voltageMarkers(
  line: TransmissionMedium,
  amplitude: number,
  samples = 800,
  breaks: number[] = [],
): Marker[] {
  const xs: number[] = [];
  const env: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const x = (line.length * i) / samples;
    xs.push(x);
    env.push(line.envelope(x).voltage);
  }

  let min = env[0] ?? 0;
  let max = env[0] ?? 0;
  for (const value of env) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (max - min < FLAT_ENVELOPE * Math.max(amplitude, 1e-6)) return [];

  const flat = FLAT_ENVELOPE * Math.max(amplitude, 1e-6);
  const window = Math.max(8, Math.round(samples / 40));
  const cuts = sectionCuts(line.length, breaks);
  const markers: Marker[] = [];
  for (let i = 1; i < env.length - 1; i++) {
    const x = xs[i] ?? 0;
    if (cuts.some((cut) => Math.abs(cut - x) < 1e-9)) continue;
    const range = sectionIndexRange(xs, cuts, x);
    if (sectionIsFlat(env, range, flat)) continue;
    if (locallyFlat(env, i, window, flat, range.start, range.end)) continue;
    if (
      oneSidedFlat(
        env,
        i,
        Math.max(4, Math.round(samples / 100)),
        1e-9 * Math.max(amplitude, 1e-6),
        range.start,
        range.end,
      )
    ) {
      continue;
    }
    const prev = env[i - 1] ?? 0;
    const curr = env[i] ?? 0;
    const next = env[i + 1] ?? 0;
    const prominence = localProminence(env, i, window, range.start, range.end);
    if (curr <= prev && curr <= next && (curr < prev || curr < next) && prominence.rise >= flat) {
      markers.push({ x, kind: 'node' });
    } else if (
      curr >= prev &&
      curr >= next &&
      (curr > prev || curr > next) &&
      prominence.fall >= flat
    ) {
      markers.push({ x, kind: 'antinode' });
    }
  }

  // Endpoints are nodes or antinodes only when the envelope actually turns
  // there. A rising or falling slope at the source is not a node.
  const first = env[0] ?? 0;
  const second = env[1] ?? 0;
  const last = env[env.length - 1] ?? 0;
  const beforeLast = env[env.length - 2] ?? 0;
  const sourceRange = sectionIndexRange(xs, cuts, 0);
  const loadRange = sectionIndexRange(xs, cuts, line.length);
  const sourceSpan = envelopeSpan(env, xs, cuts[0] ?? 0, cuts[1] ?? line.length);
  const loadSpan = envelopeSpan(
    env,
    xs,
    cuts[cuts.length - 2] ?? 0,
    cuts[cuts.length - 1] ?? line.length,
  );
  if (
    !sectionIsFlat(env, sourceRange, flat) &&
    !locallyFlat(env, 0, window, flat, sourceRange.start, sourceRange.end)
  ) {
    const kind = endpointKind(first, second, sourceSpan, flat);
    if (kind) markers.unshift({ x: 0, kind });
  }
  if (
    !sectionIsFlat(env, loadRange, flat) &&
    !locallyFlat(env, env.length - 1, window, flat, loadRange.start, loadRange.end)
  ) {
    const kind = endpointKind(last, beforeLast, loadSpan, flat);
    if (kind) markers.push({ x: line.length, kind });
  }

  for (const breakX of cuts.slice(1, -1)) {
    const kind = breakKind(line, breakX, flat);
    if (!kind) continue;
    if (markers.some((marker) => Math.abs(marker.x - breakX) < 0.01)) continue;
    markers.push({ x: breakX, kind });
  }
  markers.sort((a, b) => a.x - b.x);

  return markers;
}

function breakKind(line: TransmissionMedium, x: number, flat: number): Marker['kind'] | null {
  const mid = line.envelope(x).voltage;
  const left = line.envelope(Math.max(0, x - 0.01)).voltage;
  const right = line.envelope(Math.min(line.length, x + 0.01)).voltage;
  if (mid <= left + flat && mid <= right + flat && mid < Math.max(left, right) - flat) {
    return 'node';
  }
  if (mid >= left - flat && mid >= right - flat && mid > Math.min(left, right) + flat) {
    return 'antinode';
  }
  return null;
}

function envelopeSpan(
  env: number[],
  xs: number[],
  from: number,
  to: number,
): { min: number; max: number } {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < env.length; i++) {
    const x = xs[i] ?? 0;
    if (x < from - 1e-12 || x > to + 1e-12) continue;
    const value = env[i] ?? 0;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 0 };
  return { min, max };
}

function endpointKind(
  value: number,
  inward: number,
  span: { min: number; max: number },
  flat: number,
): Marker['kind'] | null {
  const tol = Math.max(flat, 0.02 * (span.max - span.min));
  if (value <= span.min + tol && value <= inward) return 'node';
  if (value >= span.max - tol && value >= inward) return 'antinode';
  return null;
}

function locallyFlat(
  env: number[],
  index: number,
  window: number,
  flat: number,
  rangeStart = 0,
  rangeEnd = env.length - 1,
): boolean {
  const start = Math.max(rangeStart, index - window);
  const end = Math.min(rangeEnd, index + window);
  let min = env[start] ?? 0;
  let max = min;
  for (let i = start; i <= end; i++) {
    const value = env[i] ?? 0;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return max - min < flat;
}

function sectionCuts(length: number, breaks: number[]): number[] {
  const cuts = [0, length];
  for (const value of breaks) {
    if (value > 0 && value < length) cuts.push(value);
  }
  cuts.sort((a, b) => a - b);
  return cuts.filter((value, index) => index === 0 || value - (cuts[index - 1] ?? 0) > 1e-9);
}

function sectionIndexRange(
  xs: number[],
  cuts: number[],
  x: number,
): { start: number; end: number } {
  let from = cuts[0] ?? 0;
  let to = cuts[cuts.length - 1] ?? 0;
  for (let i = 0; i < cuts.length - 1; i++) {
    const startX = cuts[i] ?? 0;
    const endX = cuts[i + 1] ?? to;
    if (x >= startX - 1e-12 && x <= endX + 1e-12) {
      from = startX;
      to = endX;
      break;
    }
  }

  let start = 0;
  let end = xs.length - 1;
  for (let i = 0; i < xs.length; i++) {
    if ((xs[i] ?? 0) >= from - 1e-12) {
      start = i;
      break;
    }
  }
  for (let i = xs.length - 1; i >= 0; i--) {
    if ((xs[i] ?? 0) <= to + 1e-12) {
      end = i;
      break;
    }
  }
  return { start, end };
}

function oneSidedFlat(
  env: number[],
  index: number,
  window: number,
  flat: number,
  rangeStart: number,
  rangeEnd: number,
): boolean {
  const leftStart = Math.max(rangeStart, index - window);
  const rightEnd = Math.min(rangeEnd, index + window);
  return spanOf(env, leftStart, index) < flat || spanOf(env, index, rightEnd) < flat;
}

function spanOf(env: number[], start: number, end: number): number {
  let min = env[start] ?? 0;
  let max = min;
  for (let i = start; i <= end; i++) {
    const value = env[i] ?? 0;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return max - min;
}

function localProminence(
  env: number[],
  index: number,
  window: number,
  rangeStart: number,
  rangeEnd: number,
): { rise: number; fall: number } {
  const start = Math.max(rangeStart, index - window);
  const end = Math.min(rangeEnd, index + window);
  let min = env[index] ?? 0;
  let max = min;
  for (let i = start; i <= end; i++) {
    const value = env[i] ?? 0;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const curr = env[index] ?? 0;
  return { rise: max - curr, fall: curr - min };
}

function sectionIsFlat(
  env: number[],
  range: { start: number; end: number },
  flat: number,
): boolean {
  let min = env[range.start] ?? 0;
  let max = min;
  for (let i = range.start; i <= range.end; i++) {
    const value = env[i] ?? 0;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return max - min < flat;
}

export function formatImpedance(z: Complex, z0: number, unit = 'Z₀'): string {
  const magnitude = mag(z);
  if (!Number.isFinite(magnitude) || magnitude > 1e4 * z0) return 'open';
  if (magnitude < 1e-3 * z0) return 'short';
  const re = z.re / z0;
  const im = z.im / z0;
  const reText = Math.abs(re) < 0.01 ? '0.00' : re.toFixed(2);
  if (Math.abs(im) < 0.01) return `${reText} ${unit}`;
  if (Math.abs(re) < 0.01) return `${im >= 0 ? '' : '−'}j${Math.abs(im).toFixed(2)} ${unit}`;
  const sign = im >= 0 ? '+' : '−';
  return `${reText} ${sign} j${Math.abs(im).toFixed(2)} ${unit}`;
}

export function formatPhaseDeg(radians: number): string {
  const deg = (radians * 180) / Math.PI;
  return `${deg.toFixed(0)}°`;
}

export function describeRegime(regime: WaveMode): string {
  switch (regime) {
    case 'traveling':
      return 'Traveling wave';
    case 'standing':
      return 'Standing wave';
    case 'hybrid':
      return 'Hybrid wave';
  }
}

export function netPowerLabel(gammaMag: number): string {
  if (gammaMag > 0.98) return 'No net power flow';
  return 'Net power → load';
}
