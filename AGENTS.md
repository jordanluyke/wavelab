You are an expert in TypeScript, Angular, and accessible interfaces. You write functional, maintainable, and accessible code following Angular and TypeScript best practices.

## Running

```bash
npm run dev # ng serve
npm test # unit tests
npm run build # dist/wavelab/browser, including public/CNAME. Stamps a build id into index.html and version.txt
npm run deploy # push that build to the gh-pages branch
```

There is no backend.

## Layout

```
src/app/pages/    routed pages, lazy-loaded
src/app/shared/   presentational components
src/app/core/     singleton services
src/app/lib/      pure helpers and the transmission-line model
src/styles.scss   global styles
public/           static files
test/             unit tests, mirroring src/
```

`@/` maps to `src/`.

Specs cover the lib helpers. A later impedance step or multi-section line should implement `TransmissionMedium` in `src/app/lib/medium.ts`. Plots already sample that interface.

## TypeScript

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid `any`; use `unknown` when the type is uncertain

## Angular

- Standalone components. Do not set `standalone: true`
- Do not set `changeDetection: ChangeDetectionStrategy.OnPush`. OnPush is the default
- Signals for state. `computed()` for derived state. Use `update` or `set`, never `mutate`
- `input()`, `output()`, and `model()` instead of the decorator equivalents
- `inject()` instead of constructor injection
- `@Service()` for singleton services, not `@Injectable({ providedIn: 'root' })`
- Native control flow (`@if`, `@for`, `@switch`)
- Class and style bindings. Do not use `ngClass` or `ngStyle`
- Host bindings belong in the component `host` object
- Lazy-load feature routes
- External templates and styles use paths relative to the component file
- Zoneless is the default. Do not add `zone.js` or call `provideZonelessChangeDetection()`

## Styles

Tailwind CSS, with a few component Sass files for canvas and control chrome.

## Waves

- Uniform lossless line, source at x = 0, load at x = L. Drawn length is 1
- Incident voltage: `A cos(kx − ωt)`
- Γ is the load reflection coefficient. 0° is an open circuit; 180° is a short
- Current uses `I+ = V+/Z0` and `I− = −V−/Z0`
- Traveling: `|Γ| = 0`. Standing: `|Γ| = 1`. Hybrid: partial reflection
- Line length is measured in wavelengths, from `0.25 λ` to `4.00 λ` in `0.25` steps. `0.25 λ` is a quarter-wave line; `0.50 λ` is a half-wave line
- Frequency is in hertz, from `0.1 Hz` to `1.0 Hz` in `0.1 Hz` steps. It sets how fast the wave oscillates
- Line length and frequency are independent controls
- `WaveClock` integrates phase from the current frequency, so changing Hz keeps the wave on the same point in its cycle
- Changing line length on a traveling wave keeps the source cycle point. On standing and hybrid waves, phase shifts by `Δ(kL)` so the load stays on the same point in its cycle
- Defaults on load and Reset: standing, `2.00 λ`, `0.5 Hz`, Γ phase `0°`, probe at the load, traces V
- First switch to hybrid, and Reset, set `|Γ|` to `0.5`
- Dotted terms open a short glossary definition
- Space pauses and resumes. Click the line to place the probe
- The V–I portrait uses equal scale on both axes, so 90° with equal amplitudes is a circle
- Uniform line is the default. Two-section view: first section Z₁, then second section Z₂, with a transition point between them
- Z₂/Z₁ ranges from 0.5 to 10. Z₁ stays 1. Second-section length defaults to 0.25 λ
- Load Γ is relative to the local Z. Transition-point Γ is computed from the second-section input impedance
- Voltage and current are the same on both sides of the transition point. Current is drawn as I·Z₁ in two-section view
- A 0.25 λ open second section locks a voltage node at the transition point; second-section voltage rise grows with Z₂/Z₁
- Transformation ratio √(Z₂/Z₁) is Steinmetz’s equal-power scaling. Observed section peaks also depend on reflection and second-section length
