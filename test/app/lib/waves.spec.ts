import {
  averagePowerOf,
  createLine,
  defaultParams,
  lengthChangePhaseShift,
  loadImpedanceOf,
  metricsOf,
  peakField,
  peakInstantaneousPower,
  voltageMarkers,
  type LineParams,
} from '@/app/lib/waves';

function params(overrides: Partial<LineParams> = {}): LineParams {
  return { ...defaultParams(), ...overrides };
}

function sampledPeakPower(
  line: { length: number; sample: (x: number, t: number) => { power: number } },
  frequency: number,
  space = 80,
  time = 80,
): number {
  const period = 1 / frequency;
  let peak = 0;
  for (let i = 0; i <= space; i++) {
    const x = (line.length * i) / space;
    for (let j = 0; j < time; j++) {
      peak = Math.max(peak, Math.abs(line.sample(x, (j / time) * period).power));
    }
  }
  return peak;
}

function peakPosition(sampleAt: (x: number) => number, length: number, samples = 400): number {
  let bestX = 0;
  let best = Number.NEGATIVE_INFINITY;
  for (let i = 0; i <= samples; i++) {
    const x = (length * i) / samples;
    const value = sampleAt(x);
    if (value > best) {
      best = value;
      bestX = x;
    }
  }
  return bestX;
}

describe('UniformLine', () => {
  it('sends the incident voltage to the right as A cos(kx − ωt)', () => {
    const lineParams = params({ gammaMag: 0, frequency: 1, amplitude: 1.2 });
    const line = createLine(lineParams);
    const t = 0.1;
    const x = 0.25;
    const k = 2 * Math.PI;
    const omega = 2 * Math.PI;
    expect(line.sample(x, t).incidentV).toBeCloseTo(1.2 * Math.cos(k * x - omega * t));
    expect(line.sample(x, t).incidentV).toBeCloseTo(line.incidentVoltage(x, t));

    const crestNow = peakPosition((position) => line.sample(position, t).incidentV, 1);
    const crestLater = peakPosition((position) => line.sample(position, t + 0.05).incidentV, 1);
    expect(crestLater).toBeGreaterThan(crestNow);
  });

  it('keeps V and I in phase on a matched line', () => {
    const matched = params({ gammaMag: 0, gammaPhase: 0 });
    const metrics = metricsOf(matched, 0.3);
    expect(metrics.regime).toBe('traveling');
    expect(metrics.viPhase).not.toBeNull();
    expect(metrics.viPhase ?? 1).toBeCloseTo(0, 5);
    expect(averagePowerOf(matched)).toBeGreaterThan(0);

    const sample = createLine(matched).sample(0.3, 0.07);
    expect(sample.totalV).toBeCloseTo(sample.totalI);
    expect(sample.power).toBeGreaterThanOrEqual(0);
  });

  it('puts a short-circuit node at the load and stores no average power', () => {
    const shorted = params({ gammaMag: 1, gammaPhase: Math.PI, frequency: 1 });
    const line = createLine(shorted);
    expect(line.envelope(shorted.length).voltage).toBeCloseTo(0, 5);
    expect(averagePowerOf(shorted)).toBeCloseTo(0, 8);
    expect(loadImpedanceOf(shorted).re).toBeCloseTo(0, 5);

    const metrics = metricsOf(shorted, 0.1);
    expect(metrics.regime).toBe('standing');
    expect(metrics.viPhase).not.toBeNull();
    expect(Math.abs(metrics.viPhase ?? 0)).toBeCloseTo(Math.PI / 2, 4);

    const nodes = voltageMarkers(line, shorted.amplitude).filter(
      (marker) => marker.kind === 'node',
    );
    expect(nodes.some((marker) => Math.abs(marker.x - 1) < 0.02)).toBe(true);
  });

  it('puts an open-circuit antinode at the load', () => {
    const open = params({ gammaMag: 1, gammaPhase: 0, frequency: 1, amplitude: 1 });
    const line = createLine(open);
    expect(line.envelope(open.length).voltage).toBeCloseTo(2, 5);
    expect(line.envelope(open.length).current).toBeCloseTo(0, 5);
  });

  it('reflects only part of a hybrid wave and still delivers net power', () => {
    const hybrid = params({ gammaMag: 0.4, gammaPhase: Math.PI / 5 });
    const line = createLine(hybrid);
    const metrics = metricsOf(hybrid, 0.4);
    expect(metrics.regime).toBe('hybrid');
    expect(metrics.averagePower).toBeGreaterThan(0);
    expect(metrics.averagePower).toBeLessThan(averagePowerOf(params({ gammaMag: 0 })));
    expect(line.envelope(0.4).voltage).toBeGreaterThan(0);

    const period = 1 / hybrid.frequency;
    const steps = 200;
    let sum = 0;
    for (let i = 0; i < steps; i++) {
      sum += line.sample(0.4, (i / steps) * period).power;
    }
    expect(sum / steps).toBeCloseTo(metrics.averagePower, 2);
  });

  it('places an A-N-A pattern on an open half-wave line', () => {
    const half = params({ gammaMag: 1, gammaPhase: 0, frequency: 0.5 });
    const kinds = voltageMarkers(createLine(half), half.amplitude).map((marker) => marker.kind);
    expect(kinds).toEqual(['antinode', 'node', 'antinode']);
  });

  it('places an N-A pattern on an open quarter-wave line', () => {
    const quarter = params({ gammaMag: 1, gammaPhase: 0, frequency: 0.25 });
    const kinds = voltageMarkers(createLine(quarter), quarter.amplitude).map(
      (marker) => marker.kind,
    );
    expect(kinds).toEqual(['node', 'antinode']);
  });

  it('scales standing-wave power from p = v·i, not peak V times peak I', () => {
    const standing = params({ gammaMag: 1, gammaPhase: 0, frequency: 1, amplitude: 1 });
    const line = createLine(standing);
    const peak = peakField(line);
    const sampled = sampledPeakPower(line, standing.frequency);
    const scaled = peakInstantaneousPower(line);

    expect(peak.voltage * peak.current).toBeGreaterThan(3);
    expect(sampled).toBeCloseTo(1, 2);
    expect(scaled).toBeCloseTo(sampled, 2);
    expect(scaled).toBeLessThan(peak.voltage * peak.current);
  });

  it('matches the traveling-wave peak power A² / Z₀', () => {
    const traveling = params({ gammaMag: 0, frequency: 1, amplitude: 1, z0: 1 });
    const line = createLine(traveling);
    expect(peakInstantaneousPower(line)).toBeCloseTo(1, 2);
    expect(sampledPeakPower(line, traveling.frequency)).toBeCloseTo(1, 2);
  });

  it('matches sampled peak power on a hybrid line', () => {
    const hybrid = params({ gammaMag: 0.5, gammaPhase: Math.PI / 5, frequency: 1 });
    const line = createLine(hybrid);
    expect(peakInstantaneousPower(line)).toBeCloseTo(sampledPeakPower(line, hybrid.frequency), 2);
  });

  it('moves the reflected crest to the left', () => {
    const line = createLine(params({ gammaMag: 1, gammaPhase: 0, frequency: 1 }));
    const t = 0.1;
    const crestNow = peakPosition((position) => line.sample(position, t).reflectedV, 1);
    const crestLater = peakPosition((position) => line.sample(position, t + 0.05).reflectedV, 1);
    expect(crestLater).toBeLessThan(crestNow);
  });
});

describe('lengthChangePhaseShift', () => {
  it('leaves traveling waves on the source cycle point', () => {
    expect(lengthChangePhaseShift('traveling', 0.25, 0.5)).toBe(0);
  });

  it('shifts standing and hybrid phase by Δ(kL)', () => {
    expect(lengthChangePhaseShift('standing', 0.25, 0.5)).toBeCloseTo(Math.PI / 2);
    expect(lengthChangePhaseShift('hybrid', 0.5, 1)).toBeCloseTo(Math.PI);
  });

  it('keeps open-load voltage continuous when a standing line changes length', () => {
    const frequency = 0.1;
    const omega = 2 * Math.PI * frequency;
    const phase = 0.7;
    const time = phase / omega;
    const before = createLine(
      params({
        gammaMag: 1,
        gammaPhase: 0,
        frequency,
        phaseVelocity: frequency / 0.25,
      }),
    ).sample(1, time).totalV;
    const shift = lengthChangePhaseShift('standing', 0.25, 0.5);
    const after = createLine(
      params({
        gammaMag: 1,
        gammaPhase: 0,
        frequency,
        phaseVelocity: frequency / 0.5,
      }),
    ).sample(1, (phase + shift) / omega).totalV;
    expect(after).toBeCloseTo(before);
  });
});
