import { GLOSSARY } from '@/app/lib/glossary';

describe('GLOSSARY', () => {
  it('gives every term a short definition', () => {
    for (const [key, definition] of Object.entries(GLOSSARY)) {
      expect(definition.length, key).toBeGreaterThan(20);
    }
  });

  it('explains Z as impedance in the Z tooltips', () => {
    expect(GLOSSARY.impedance).toMatch(/Z is impedance/);
    expect(GLOSSARY.impedance).toMatch(/voltage/);
    expect(GLOSSARY.impedance).toMatch(/current/);
    for (const key of ['z0', 'z1', 'z2', 'impedanceRatio', 'transformationRatio'] as const) {
      expect(GLOSSARY[key], key).toMatch(/impedance|voltage/);
    }
  });
});
