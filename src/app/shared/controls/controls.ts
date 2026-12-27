import { Component, inject } from '@angular/core';
import { LabState } from '@/app/core/lab-state';
import { WaveClock } from '@/app/core/wave-clock';
import type { LineTopology } from '@/app/lib/compound-line';
import type { TraceVisibility, WaveMode } from '@/app/lib/waves';
import { Term } from '@/app/shared/term/term';

@Component({
  selector: 'app-controls',
  imports: [Term],
  templateUrl: './controls.html',
  styleUrl: './controls.scss',
})
export class Controls {
  protected readonly state = inject(LabState);
  protected readonly clock = inject(WaveClock);

  protected setTopology(topology: LineTopology): void {
    this.state.setTopology(topology);
  }

  protected setMode(mode: WaveMode): void {
    this.state.setMode(mode);
  }

  protected setTraces(traces: TraceVisibility): void {
    this.state.traces.set(traces);
  }

  protected readonly setWavesOnLine = (value: number): void => {
    const previous = this.state.wavesOnLine();
    this.state.setWavesOnLine(value);
    this.clock.anchorLengthChange(previous, value);
  };

  protected readonly setFrequency = (value: number): void => {
    this.state.frequency.set(Math.round(value * 10) / 10);
  };

  protected readonly setGammaMag = (value: number): void => {
    this.state.gammaMag.set(value);
  };

  protected readonly setGammaPhase = (value: number): void => {
    this.state.gammaPhaseDeg.set(value);
  };

  protected readonly setImpedanceRatio = (value: number): void => {
    this.state.setImpedanceRatio(value);
  };

  protected readonly setSecondSectionWaves = (value: number): void => {
    this.state.setSecondSectionWaves(value);
  };

  protected readonly setProbe = (value: number): void => {
    this.state.probeX.set(value);
  };

  protected readonly setShowIncident = (value: boolean): void => {
    this.state.showIncident.set(value);
  };

  protected readonly setShowReflected = (value: boolean): void => {
    this.state.showReflected.set(value);
  };

  protected readonly setShowTotal = (value: boolean): void => {
    this.state.showTotal.set(value);
  };

  protected onNumber(event: Event, write: (value: number) => void): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    write(Number(input.value));
  }

  protected onCheck(event: Event, write: (value: boolean) => void): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    write(input.checked);
  }

  protected reset(): void {
    this.state.reset();
    this.clock.playing.set(true);
    this.clock.reset();
  }
}
