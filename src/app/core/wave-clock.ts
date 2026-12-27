import { DestroyRef, Service, inject, signal } from '@angular/core';
import { LabState } from '@/app/core/lab-state';
import { lengthChangePhaseShift } from '@/app/lib/waves';

const TWO_PI = 2 * Math.PI;

/**
 * Shared animation clock. Plots subscribe and redraw from requestAnimationFrame
 * so the canvas can run at display rate without forcing Angular to refresh
 * every numeric readout on every frame.
 *
 * Phase is integrated from the current frequency, so changing Hz keeps the
 * wave on the same point in its cycle. Changing line length on a standing or
 * hybrid wave shifts phase by Δ(kL), so the load stays on that same point.
 */
@Service()
export class WaveClock {
  readonly playing = signal(true);
  /** Elapsed animation time in seconds, throttled for labels. */
  readonly time = signal(0);

  private seconds = 0;
  private phase = 0;
  private frame = 0;
  private lastStamp = 0;
  private lastUiStamp = 0;
  private view: Window | null = null;
  private readonly listeners = new Set<(time: number, phase: number) => void>();
  private readonly state = inject(LabState);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.detach());
  }

  now(): number {
    return this.seconds;
  }

  subscribe(listener: (time: number, phase: number) => void): () => void {
    this.listeners.add(listener);
    listener(this.seconds, this.phase);
    return () => this.listeners.delete(listener);
  }

  attach(view: Window): void {
    if (this.view) return;
    this.view = view;
    this.lastStamp = view.performance.now();
    this.lastUiStamp = this.lastStamp;
    const tick = (stamp: number) => {
      const dt = Math.min(0.05, (stamp - this.lastStamp) / 1000);
      this.lastStamp = stamp;
      if (this.playing()) {
        this.seconds += dt;
        this.phase += TWO_PI * this.state.frequency() * dt;
      }
      for (const listener of this.listeners) listener(this.seconds, this.phase);
      if (stamp - this.lastUiStamp > 80) {
        this.time.set(this.seconds);
        this.lastUiStamp = stamp;
      }
      this.frame = view.requestAnimationFrame(tick);
    };
    this.frame = view.requestAnimationFrame(tick);
  }

  detach(): void {
    if (this.view && this.frame) this.view.cancelAnimationFrame(this.frame);
    this.view = null;
    this.frame = 0;
    this.listeners.clear();
  }

  toggle(): void {
    this.playing.update((value) => !value);
  }

  anchorLengthChange(previousWavesOnLine: number, nextWavesOnLine: number): void {
    const shift = lengthChangePhaseShift(this.state.mode(), previousWavesOnLine, nextWavesOnLine);
    if (shift === 0) return;
    this.phase += shift;
    for (const listener of this.listeners) listener(this.seconds, this.phase);
  }

  reset(): void {
    this.seconds = 0;
    this.phase = 0;
    this.time.set(0);
    for (const listener of this.listeners) listener(this.seconds, this.phase);
  }
}
