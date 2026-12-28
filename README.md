# WaveLab

An interactive Angular page for waves on a transmission line. It animates the incident wave, the reflected wave, and their sum, and it shows how the load reflection coefficient Γ turns a traveling wave into a hybrid or standing wave. A two-section view splits the line into two successive sections with a transition point and impedance ratio Z₂/Z₁.

Angular, standalone components, signals, and zoneless change detection. Canvas plots, Tailwind CSS, and Vitest.

## Setup

```bash
npm i
npm run dev
```

Open `http://localhost:4200/`.

```bash
npm test
npm run build
```

The production build is written to `dist/wavelab/browser`. `public/CNAME` is copied there for GitHub Pages (`wavelab.jordanluyke.com`).

```bash
npm run deploy
```

Deploy builds that folder and pushes it to `gh-pages`. The first run creates the branch. It does not switch your current branch.

## What you can change

- Line length in wavelengths, from `0.25 λ` to `4.00 λ` in `0.25` steps
- Frequency in hertz, from `0.1 Hz` to `1.0 Hz` in `0.1 Hz` steps
- `|Γ|` from 0 to 1 and phase from 0° to 180°
- Traveling, standing, or hybrid mode
- Probe position
- Incident, reflected, and total traces
- Voltage, current, or both
- Uniform line, or two successive sections with a transition point
- Impedance ratio Z₂/Z₁ from 0.1 to 10
- Second-section length in wavelengths

The lab opens on a standing wave, a `2.00 λ` line, `0.5 Hz`, Γ phase `0°`, and voltage traces. Line length sets the pattern on the line. Frequency sets how fast that pattern oscillates. Changing frequency keeps the wave on the same point in its cycle. Changing line length on a standing or hybrid wave keeps the load on that same point; a traveling wave keeps the source.

Dotted terms have a short explanation. Space pauses the animation. Click the line to place the probe.

The V–I portrait is a line when the waves travel on a matched load, and a circle or ellipse when the wave is standing. The portrait uses equal scale on both axes. Average power is positive for traveling and hybrid waves, and zero for a pure standing wave.

Γ is defined at the load, relative to the local characteristic impedance. On a two-section line, a partial reflection appears at the transition point when Z₂ ≠ Z₁. Voltage and current stay the same on both sides. Steinmetz’s transformation ratio √(Z₂/Z₁) is the equal-power scaling of peak voltage and current; the peaks drawn here also depend on the load and the second-section length. A 0.25 λ open second section locks a voltage node at the transition point, and the second-section voltage rise grows with Z₂/Z₁.
