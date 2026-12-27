import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { GLOSSARY, type GlossaryKey } from '@/app/lib/glossary';

let nextTermId = 0;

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
  },
})
export class Term {
  readonly key = input.required<GlossaryKey>();
  readonly align = input<'start' | 'end'>('start');
  readonly name = input<string>('');

  protected readonly open = signal(false);
  protected readonly tipId = `term-tip-${nextTermId++}`;
  protected readonly definition = computed(() => GLOSSARY[this.key()]);

  private readonly host = inject(ElementRef<HTMLElement>);
  private pinned = false;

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
}
