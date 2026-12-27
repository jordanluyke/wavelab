import { Component } from '@angular/core';
import { Term } from '@/app/shared/term/term';

@Component({
  selector: 'app-info-panel',
  imports: [Term],
  templateUrl: './info-panel.html',
  host: {
    class: 'flex flex-col gap-4',
  },
})
export class InfoPanel {}
