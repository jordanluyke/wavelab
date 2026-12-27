import { formatTick } from '@/app/lib/canvas';

describe('formatTick', () => {
  it('labels the zero line as 0', () => {
    expect(formatTick(0)).toBe('0');
    expect(formatTick(-0)).toBe('0');
  });

  it('drops the decimal on whole-number ticks', () => {
    expect(formatTick(2)).toBe('2');
    expect(formatTick(-1)).toBe('-1');
  });

  it('keeps one decimal on fractional ticks', () => {
    expect(formatTick(0.5)).toBe('0.5');
  });
});
