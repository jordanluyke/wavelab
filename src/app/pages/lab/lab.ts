import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { LabState } from '@/app/core/lab-state';
import { WaveClock } from '@/app/core/wave-clock';
import { Controls } from '@/app/shared/controls/controls';
import { InfoPanel } from '@/app/shared/info-panel/info-panel';
import { InsightPlots } from '@/app/shared/insight-plots/insight-plots';
import { LinePlot } from '@/app/shared/line-plot/line-plot';
import { Term } from '@/app/shared/term/term';

@Component({
  selector: 'app-lab',
  imports: [LinePlot, InsightPlots, Controls, InfoPanel, Term],
  templateUrl: './lab.html',
  host: {
    '(document:keydown)': 'onKey($event)',
  },
})
export class Lab {
  protected readonly state = inject(LabState);
  protected readonly clock = inject(WaveClock);

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    if (view) this.clock.attach(view);
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key !== ' ' && event.key !== 'Spacebar') return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' || target.tagName === 'BUTTON')
    ) {
      return;
    }
    event.preventDefault();
    this.clock.toggle();
  }
}
