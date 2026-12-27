import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { GLOSSARY, type GlossaryKey } from '@/app/lib/glossary';

let nextTermId = 0;

const VIEWPORT_PAD = 8;
const TIP_GAP_REM = 0.4;

/**
 * Inline glossary trigger. Hover, focus, and tap all reveal the definition,
 * so the help works with a mouse, keyboard, or touch screen.
 */
@Component({
  selector: 'app-term',
  templateUrl: './term.html',
  styleUrl: './term.scss',
  host: {
    '(document:pointerdown)': 'onDocumentPointer($event)',
    '(document:keydown.escape)': 'close()',
    '(window:resize)': 'onViewportChange()',
    '(window:scroll)': 'onViewportChange()',
  },
})
export class Term {
  readonly key = input.required<GlossaryKey>();
  readonly align = input<'start' | 'end'>('start');
  readonly name = input<string>('');

  protected readonly open = signal(false);
  protected readonly placed = signal(false);
  protected readonly above = signal(false);
  protected readonly shiftX = signal(0);
  protected readonly tipId = `term-tip-${nextTermId++}`;
  protected readonly definition = computed(() => GLOSSARY[this.key()]);

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly tip = viewChild<ElementRef<HTMLElement>>('tip');
  private pinned = false;

  constructor() {
    afterRenderEffect(() => {
      if (!this.open()) {
        this.resetPlacement();
        return;
      }
      this.placeTip();
    });
  }

  protected show(): void {
    this.open.set(true);
  }

  protected hide(): void {
    if (!this.pinned) this.open.set(false);
  }

  protected toggle(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.pinned = !this.pinned;
    this.open.set(this.pinned);
  }

  protected close(): void {
    this.pinned = false;
    this.open.set(false);
  }

  protected onDocumentPointer(event: Event): void {
    const target = event.target;
    if (!(target instanceof Node) || this.host.nativeElement.contains(target)) return;
    this.close();
  }

  protected onViewportChange(): void {
    if (this.open()) this.placeTip();
  }

  private resetPlacement(): void {
    if (this.placed()) this.placed.set(false);
    if (this.above()) this.above.set(false);
    if (this.shiftX() !== 0) this.shiftX.set(0);
  }

  private placeTip(): void {
    const tip = this.tip()?.nativeElement;
    const anchor = this.host.nativeElement.querySelector('.term');
    if (!tip || !(anchor instanceof HTMLElement)) return;

    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const anchorRect = anchor.getBoundingClientRect();
    const tipWidth = tip.offsetWidth;
    const tipHeight = tip.offsetHeight;
    const gap = TIP_GAP_REM * rootFontSize();

    const naturalLeft = this.align() === 'end' ? anchorRect.right - tipWidth : anchorRect.left;
    let left = naturalLeft;
    left = Math.min(left, viewportWidth - VIEWPORT_PAD - tipWidth);
    left = Math.max(VIEWPORT_PAD, left);
    const shift = Math.round(left - naturalLeft);

    const spaceBelow = viewportHeight - VIEWPORT_PAD - (anchorRect.bottom + gap);
    const spaceAbove = anchorRect.top - VIEWPORT_PAD - gap;
    const placeAbove = tipHeight > spaceBelow && spaceAbove > spaceBelow;

    if (this.shiftX() !== shift) this.shiftX.set(shift);
    if (this.above() !== placeAbove) this.above.set(placeAbove);
    if (!this.placed()) this.placed.set(true);
  }
}

function rootFontSize(): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}
