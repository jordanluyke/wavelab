import { add, arg, div, expj, instantaneous, mag, mul } from '@/app/lib/complex';

describe('complex', () => {
  it('multiplies and divides phasors', () => {
    const a = expj(Math.PI / 2);
    const b = expj(Math.PI / 4);
    const product = mul(a, b);
    expect(mag(product)).toBeCloseTo(1);
    expect(arg(product)).toBeCloseTo((3 * Math.PI) / 4);
    const quotient = div(product, b);
    expect(quotient.re).toBeCloseTo(a.re);
    expect(quotient.im).toBeCloseTo(a.im);
  });

  it('matches A cos(kx − ωt) under the e^{-jωt} convention', () => {
    const k = 2;
    const x = 0.3;
    const omega = 5;
    const t = 0.2;
    const phasor = expj(k * x);
    expect(instantaneous(phasor, omega, t)).toBeCloseTo(Math.cos(k * x - omega * t));
    expect(add(phasor, { re: 0, im: 0 })).toEqual(phasor);
  });
});
