/** Minimal complex arithmetic for phasors on a transmission line. */

export interface Complex {
  re: number;
  im: number;
}

export function complex(re: number, im = 0): Complex {
  return { re, im };
}

export function add(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function sub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function mul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

export function scale(a: Complex, s: number): Complex {
  return { re: a.re * s, im: a.im * s };
}

export function div(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: Number.POSITIVE_INFINITY, im: Number.POSITIVE_INFINITY };
  return { re: (a.re * b.re + a.im * b.im) / denom, im: (a.im * b.re - a.re * b.im) / denom };
}

export function mag(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function arg(a: Complex): number {
  return Math.atan2(a.im, a.re);
}

/** e^{jθ} */
export function expj(theta: number): Complex {
  return { re: Math.cos(theta), im: Math.sin(theta) };
}

/**
 * Instantaneous value of a phasor under the e^{-jωt} convention:
 * v(t) = Re{ V e^{-jωt} } = Re(V) cos(ωt) + Im(V) sin(ωt).
 */
export function instantaneous(phasor: Complex, omega: number, t: number): number {
  const wt = omega * t;
  return phasor.re * Math.cos(wt) + phasor.im * Math.sin(wt);
}

/** Wrap an angle into (−π, π]. */
export function wrapAngle(theta: number): number {
  const twoPi = 2 * Math.PI;
  let wrapped = theta % twoPi;
  if (wrapped <= -Math.PI) wrapped += twoPi;
  if (wrapped > Math.PI) wrapped -= twoPi;
  return wrapped;
}
