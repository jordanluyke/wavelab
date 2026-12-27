import { mag } from '@/app/lib/complex';
import {
  createCompoundLine,
  secondSectionLengthOf,
  transformationRatioOf,
  transitionGammaOf,
  type MediumParams,
} from '@/app/lib/compound-line';
import {
  createLine,
  defaultParams,
  peakInstantaneousPower,
  voltageMarkers,
  type LineParams,
} from '@/app/lib/waves';

function params(overrides: Partial<MediumParams> = {}): MediumParams {
  const base: LineParams = defaultParams();
  return {
    ...base,
    topology: 'two-section',
    z2: base.z0,
    transitionX: 0.5,
    frequency: 1,
    phaseVelocity: 1,
    amplitude: 1,
    ...overrides,
  };
}

describe('CompoundLine', () => {
  it('matches the uniform line when Z₂ / Z₁ = 1', () => {
    const shared = params({
      z2: 1,
      gammaMag: 0.4,
      gammaPhase: Math.PI / 5,
      transitionX: 0.37,
    });
    const compound = createCompoundLine(shared);
    const uniform = createLine(shared);

    for (const x of [0, 0.2, 0.37, 0.6, 1]) {
      const a = compound.phasors(x);
      const b = uniform.phasors(x);
      expect(a.totalV.re).toBeCloseTo(b.totalV.re, 6);
      expect(a.totalV.im).toBeCloseTo(b.totalV.im, 6);
      expect(a.totalI.re).toBeCloseTo(b.totalI.re, 6);
      expect(a.totalI.im).toBeCloseTo(b.totalI.im, 6);
    }
    expect(compound.averagePower()).toBeCloseTo(uniform.averagePower(), 6);
    expect(mag(transitionGammaOf(shared))).toBeCloseTo(shared.gammaMag, 6);
  });

  it('keeps voltage and current the same on both sides of the transition point', () => {
    const line = createCompoundLine(
      params({ z2: 4, gammaMag: 1, gammaPhase: 0, transitionX: 0.62 }),
    );
    const left = line.phasors(line.transitionX);
    const right = line.secondSectionPhasorsAtTransition();
    expect(left.totalV.re).toBeCloseTo(right.totalV.re, 6);
    expect(left.totalV.im).toBeCloseTo(right.totalV.im, 6);
    expect(left.totalI.re).toBeCloseTo(right.totalI.re, 6);
    expect(left.totalI.im).toBeCloseTo(right.totalI.im, 6);
  });

  it('uses Steinmetz’s transformation ratio √(Z₂ / Z₁)', () => {
    expect(transformationRatioOf(params({ z0: 1, z2: 4 }))).toBeCloseTo(2, 8);
    expect(transformationRatioOf(params({ z0: 200, z2: 800 }))).toBeCloseTo(2, 8);
  });

  it('satisfies Steinmetz equations (9) through (11) at the transition point', () => {
    const line = createCompoundLine(params({ z0: 1, z2: 4, gammaMag: 0, gammaPhase: 0 }));
    const waves = line.steinmetzWaves();
    const n = waves.transformationRatio;

    expect(waves.ePrime / waves.e1).toBeCloseTo(Math.cos(waves.gamma1), 6);
    expect(waves.iPrime / waves.i1).toBeCloseTo(Math.cos(waves.delta1), 6);
    expect(waves.ePrime / waves.e2).toBeCloseTo(Math.cos(waves.gamma2), 6);
    expect(waves.iPrime / waves.i2).toBeCloseTo(Math.cos(waves.delta2), 6);
    expect(waves.e2 / waves.i2).toBeCloseTo(4, 5);
    expect(n).toBeCloseTo(Math.sqrt(4), 8);

    // Book identities for characteristic maxima: e₂ / e₁ = n and i₂ / i₁ = 1 / n.
    const e1 = 1;
    const i1 = 1;
    const e2 = e1 * n;
    const i2 = i1 / n;
    expect(e1 / e2).toBeCloseTo(Math.sqrt(1 / 4), 8);
    expect(i1 / i2).toBeCloseTo(Math.sqrt(4 / 1), 8);

    const ePrime = 0.4;
    const iPrime = 0.4;
    const cosGamma1 = ePrime / e1;
    const cosDelta1 = iPrime / i1;
    const cosGamma2 = ePrime / e2;
    const cosDelta2 = iPrime / i2;
    expect(cosGamma2 / cosGamma1).toBeCloseTo(e1 / e2, 8);
    expect(cosDelta2 / cosDelta1).toBeCloseTo(i1 / i2, 8);
    expect(cosGamma1 * cosDelta1).toBeCloseTo(cosGamma2 * cosDelta2, 8);
  });

  it('raises second-section voltage with the transformation ratio on a traveling wave', () => {
    const book = createCompoundLine(params({ z0: 1, z2: 4, gammaMag: 0, gammaPhase: 0 }));
    const waves = book.steinmetzWaves();
    expect(waves.transformationRatio).toBeCloseTo(2, 8);
    expect(waves.e2 / waves.e1).toBeGreaterThan(1);
    expect(waves.i2 / waves.i1).toBeLessThan(1);

    const mild = createCompoundLine(params({ z2: 2, gammaMag: 0 }));
    const steep = createCompoundLine(params({ z2: 8, gammaMag: 0 }));
    expect(steep.voltageRise()).toBeGreaterThan(mild.voltageRise());
  });

  it('represents the transition as a partial reflection when Z₂ ≠ Z₁', () => {
    const matchedHighZ = params({ z2: 4, gammaMag: 0, gammaPhase: 0 });
    const gamma = transitionGammaOf(matchedHighZ);
    expect(mag(gamma)).toBeCloseTo((4 - 1) / (4 + 1), 6);
    expect(gamma.re).toBeGreaterThan(0);

    const line = createCompoundLine(matchedHighZ);
    const left = line.phasors(line.transitionX);
    const transmitted = line.secondSectionPhasorsAtTransition();
    expect(mag(left.totalI)).toBeCloseTo(mag(transmitted.totalI), 6);
    expect(mag(left.reflectedI)).toBeGreaterThan(0);
    expect(line.averagePower()).toBeGreaterThan(0);
    expect(line.averagePower()).toBeLessThan(0.5);
  });

  it('locks a voltage node at the transition point of an open quarter-wave second section', () => {
    const locked = params({
      z2: 6,
      gammaMag: 1,
      gammaPhase: 0,
      transitionX: 0.75,
      frequency: 1,
      phaseVelocity: 1,
    });
    expect(secondSectionLengthOf(locked)).toBeCloseTo(0.25, 8);

    const line = createCompoundLine(locked);
    expect(line.envelope(line.transitionX).voltage).toBeLessThan(0.05);
    expect(line.envelope(locked.length).voltage).toBeGreaterThan(4);
    expect(line.voltageRise()).toBeGreaterThan(4);

    const nodes = voltageMarkers(line, locked.amplitude).filter((marker) => marker.kind === 'node');
    expect(nodes.some((marker) => Math.abs(marker.x - line.transitionX) < 0.03)).toBe(true);
    expect(
      voltageMarkers(line, locked.amplitude, 800, [line.transitionX]).some(
        (marker) => marker.kind === 'node' && Math.abs(marker.x - line.transitionX) < 1e-9,
      ),
    ).toBe(true);
  });

  it('moves the second-section peak when the impedance ratio changes', () => {
    const low = createCompoundLine(
      params({ z2: 0.5, gammaMag: 1, gammaPhase: 0, transitionX: 0.75 }),
    );
    const high = createCompoundLine(
      params({ z2: 8, gammaMag: 1, gammaPhase: 0, transitionX: 0.75 }),
    );
    expect(high.envelope(1).voltage).toBeGreaterThan(low.envelope(1).voltage);
    expect(high.envelope(high.transitionX).voltage).toBeLessThan(0.08);
    expect(low.envelope(low.transitionX).voltage).toBeLessThan(0.08);
  });

  it('stores no average power when the load is lossless', () => {
    const line = createCompoundLine(params({ z2: 5, gammaMag: 1, gammaPhase: 0 }));
    expect(line.averagePower()).toBeCloseTo(0, 8);
    expect(line.sourceReflectionMag()).toBeCloseTo(1, 6);
  });

  it('does not invent second-section nodes on a matched second section', () => {
    const matched = params({
      z2: 2,
      gammaMag: 0,
      gammaPhase: 0,
      frequency: 0.5,
      phaseVelocity: 0.25,
      transitionX: 0.875,
    });
    const line = createCompoundLine(matched);
    const markers = voltageMarkers(line, matched.amplitude, 800, [matched.transitionX]);
    expect(markers.some((marker) => marker.x > matched.transitionX + 0.02)).toBe(false);
    expect(markers.length).toBeGreaterThan(0);
    expect(new Set(markers.map((marker) => marker.x)).size).toBe(markers.length);
    expect(
      voltageMarkers(line, matched.amplitude).some(
        (marker) => marker.x > matched.transitionX + 0.02,
      ),
    ).toBe(false);
  });

  it('does not plant a false source node when the second section is not a quarter-wave', () => {
    const detuned = params({
      z2: 2,
      gammaMag: 1,
      gammaPhase: 0,
      frequency: 0.5,
      phaseVelocity: 0.25,
      transitionX: 0.85,
    });
    const line = createCompoundLine(detuned);
    const markers = voltageMarkers(line, detuned.amplitude, 800, [detuned.transitionX]);
    expect(line.envelope(0).voltage).toBeGreaterThan(1);
    expect(markers.some((marker) => marker.x === 0 && marker.kind === 'node')).toBe(false);

    const leftNodes = markers
      .filter((marker) => marker.kind === 'node' && marker.x < detuned.transitionX - 0.02)
      .map((marker) => marker.x);
    for (let i = 1; i < leftNodes.length; i++) {
      expect((leftNodes[i] ?? 0) - (leftNodes[i - 1] ?? 0)).toBeCloseTo(0.25, 2);
    }
  });

  it('tracks peak instantaneous power on a two-section standing wave', () => {
    const standing = params({
      z2: 2,
      gammaMag: 1,
      gammaPhase: 0,
      frequency: 1,
      transitionX: 0.875,
    });
    const line = createCompoundLine(standing);
    const period = 1 / standing.frequency;
    let sampled = 0;
    for (let i = 0; i <= 80; i++) {
      const x = (line.length * i) / 80;
      for (let j = 0; j < 80; j++) {
        sampled = Math.max(sampled, Math.abs(line.sample(x, (j / 80) * period).power));
      }
    }
    expect(peakInstantaneousPower(line)).toBeCloseTo(sampled, 2);
    expect(sampled).toBeGreaterThan(0.2);
  });
});
