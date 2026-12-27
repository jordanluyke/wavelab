import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { LabState } from '@/app/core/lab-state';
import { WaveClock } from '@/app/core/wave-clock';
import {
  COLORS,
  drawFrame,
  drawHorizontalGrid,
  plotBox,
  prepareCanvas,
  strokePolyline,
  xToPx,
  yToPx,
  type PlotBox,
} from '@/app/lib/canvas';
import type { TransmissionMedium } from '@/app/lib/medium';
import { Term } from '@/app/shared/term/term';

const PAD = { left: 56, right: 18, top: 42, bottom: 36 };
const SAMPLES = 480;

@Component({
  selector: 'app-line-plot',
  imports: [Term],
  templateUrl: './line-plot.html',
  styleUrl: './line-plot.scss',
})
export class LinePlot {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly state = inject(LabState);
  private readonly clock = inject(WaveClock);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const stop = this.clock.subscribe((_time, phase) => this.paint(phase));
      this.destroyRef.onDestroy(stop);
    });
  }

  protected onPointer(event: PointerEvent): void {
    const canvas = this.canvas().nativeElement;
    canvas.setPointerCapture(event.pointerId);
    this.moveProbe(event);
  }

  protected onDrag(event: PointerEvent): void {
    if (!this.canvas().nativeElement.hasPointerCapture(event.pointerId)) return;
    this.moveProbe(event);
  }

  private moveProbe(event: PointerEvent): void {
    const canvas = this.canvas().nativeElement;
    const box = plotBox(canvas, PAD);
    const rect = canvas.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - box.pad.left) / box.plotWidth;
    this.state.setProbeFromRatio(ratio);
  }

  private paint(phase: number): void {
    const canvas = this.canvas().nativeElement;
    const ctx = prepareCanvas(canvas);
    if (!ctx) return;

    const box = plotBox(canvas, PAD);
    const params = this.state.params();
    const line = this.state.line();
    const time = phase / this.state.metrics().omega;
    const yMax = this.yMax();
    const showV = this.state.traces() !== 'current';
    const showI = this.state.traces() !== 'voltage';

    drawFrame(ctx, box);
    this.drawSections(ctx, box, params.length);
    drawHorizontalGrid(ctx, box, yMax, gridTicks(yMax, params.amplitude));
    this.drawXAxis(ctx, box, params.length);
    this.drawTerminations(ctx, box);
    this.drawTransition(ctx, box, params.length);

    if (this.state.showIncident()) {
      this.drawField(ctx, box, line, time, params.length, yMax, 'incident', showV, showI);
    }
    if (this.state.showReflected() && this.state.sourceGammaMag() > 0.005) {
      this.drawField(ctx, box, line, time, params.length, yMax, 'reflected', showV, showI);
    }
    if (this.state.showTotal()) {
      this.drawField(ctx, box, line, time, params.length, yMax, 'total', showV, showI);
    }

    this.drawMarkers(ctx, box);
    this.drawProbe(ctx, box, params.length);
    this.drawTopLabels(ctx, box, params.length);
    this.drawYLabel(ctx, box, showV, showI);
  }

  private yMax(): number {
    const params = this.state.params();
    const peak = this.state.peak();
    return Math.max(
      0.6,
      params.amplitude * 2.35,
      peak.voltage * 1.15,
      peak.current * params.z0 * 1.15,
    );
  }

  private drawField(
    ctx: CanvasRenderingContext2D,
    box: PlotBox,
    line: TransmissionMedium,
    time: number,
    length: number,
    yMax: number,
    kind: 'incident' | 'reflected' | 'total',
    showV: boolean,
    showI: boolean,
  ): void {
    const color = COLORS[kind];
    const split = kind !== 'total' && this.state.twoSection();
    const ranges = split
      ? [
          { from: 0, to: this.state.params().transitionX },
          { from: this.state.params().transitionX, to: length },
        ]
      : [{ from: 0, to: length }];

    for (const range of ranges) {
      if (showV) {
        strokePolyline(
          ctx,
          this.trace(box, line, time, length, yMax, kind, 'v', range.from, range.to),
          color,
          kind === 'total' ? 2.4 : 1.5,
        );
      }
      if (showI) {
        strokePolyline(
          ctx,
          this.trace(box, line, time, length, yMax, kind, 'i', range.from, range.to),
          color,
          kind === 'total' ? 2.1 : 1.3,
          [5, 4],
        );
      }
    }
  }

  private trace(
    box: PlotBox,
    line: TransmissionMedium,
    time: number,
    length: number,
    yMax: number,
    kind: 'incident' | 'reflected' | 'total',
    quantity: 'v' | 'i',
    from: number,
    to: number,
  ): Array<{ x: number; y: number }> {
    const z0 = this.state.params().z0;
    const points: Array<{ x: number; y: number }> = [];
    const span = Math.max(to - from, 0);
    const samples = Math.max(2, Math.round(SAMPLES * (span / length)));
    for (let i = 0; i <= samples; i++) {
      const x = from + (span * i) / samples;
      const sample = line.sample(this.sampleX(x, from, to, i, samples), time);
      const value =
        quantity === 'v'
          ? kind === 'incident'
            ? sample.incidentV
            : kind === 'reflected'
              ? sample.reflectedV
              : sample.totalV
          : (kind === 'incident'
              ? sample.incidentI
              : kind === 'reflected'
                ? sample.reflectedI
                : sample.totalI) * z0;
      points.push({ x: xToPx(box, x, length), y: yToPx(box, value, yMax) });
    }
    return points;
  }

  private sampleX(x: number, from: number, to: number, i: number, samples: number): number {
    if (!this.state.twoSection()) return x;
    const transition = this.state.params().transitionX;
    if (to === transition && i === samples) return Math.max(from, transition - 1e-9);
    if (from === transition && i === 0) return Math.min(to, transition + 1e-9);
    return x;
  }

  private drawMarkers(ctx: CanvasRenderingContext2D, box: PlotBox): void {
    if (!this.state.showTotal()) return;
    const length = this.state.params().length;
    ctx.font = '10px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const marker of this.state.markers()) {
      const x = xToPx(box, marker.x, length);
      ctx.fillStyle = marker.kind === 'node' ? COLORS.node : COLORS.antinode;
      ctx.fillRect(x - 0.7, box.pad.top, 1.4, 12);
      ctx.fillText(marker.kind === 'node' ? 'N' : 'A', x, box.pad.top + 14);
    }
  }

  private drawProbe(ctx: CanvasRenderingContext2D, box: PlotBox, length: number): void {
    const x = xToPx(box, this.state.probeX(), length);
    ctx.save();
    ctx.strokeStyle = COLORS.probe;
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, box.pad.top);
    ctx.lineTo(x, box.pad.top + box.plotHeight);
    ctx.stroke();
    ctx.restore();
  }

  private drawXAxis(ctx: CanvasRenderingContext2D, box: PlotBox, length: number): void {
    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const ratio of [0, 0.25, 0.5, 0.75, 1]) {
      const x = xToPx(box, ratio * length, length);
      ctx.fillText(
        ratio === 0 || ratio === 1 ? `${ratio === 0 ? '0' : 'L'}` : `${ratio}L`,
        x,
        box.pad.top + box.plotHeight + 8,
      );
    }
  }

  private drawTerminations(ctx: CanvasRenderingContext2D, box: PlotBox): void {
    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('source', box.pad.left, box.height - 16);
    ctx.textAlign = 'right';
    ctx.fillText('load', box.pad.left + box.plotWidth, box.height - 16);
  }

  private drawSections(ctx: CanvasRenderingContext2D, box: PlotBox, length: number): void {
    if (!this.state.twoSection()) return;
    const transition = xToPx(box, this.state.params().transitionX, length);
    ctx.fillStyle = COLORS.firstSection;
    ctx.fillRect(box.pad.left, box.pad.top, transition - box.pad.left, box.plotHeight);
    ctx.fillStyle = COLORS.secondSection;
    ctx.fillRect(
      transition,
      box.pad.top,
      box.pad.left + box.plotWidth - transition,
      box.plotHeight,
    );
  }

  private drawTransition(ctx: CanvasRenderingContext2D, box: PlotBox, length: number): void {
    if (!this.state.twoSection()) return;
    const transitionX = this.state.params().transitionX;
    const x = xToPx(box, transitionX, length);
    ctx.save();
    ctx.strokeStyle = COLORS.transitionPoint;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, box.pad.top);
    ctx.lineTo(x, box.pad.top + box.plotHeight);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = COLORS.muted;
    ctx.font = '10px "DM Sans", sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('section 1', box.pad.left + 6, box.pad.top + 28);
    ctx.textAlign = 'right';
    ctx.fillText('section 2', box.pad.left + box.plotWidth - 6, box.pad.top + 28);

    if (this.state.nodeLockedAtTransition()) {
      ctx.fillStyle = COLORS.transitionPoint;
      ctx.textAlign = 'center';
      ctx.fillText('node locked', x, box.pad.top + box.plotHeight - 16);
    }
  }

  private drawTopLabels(ctx: CanvasRenderingContext2D, box: PlotBox, length: number): void {
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.fillStyle = COLORS.power;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(this.state.powerLabel(), box.pad.left + box.plotWidth, 6);

    const labels: Array<{ text: string; x: number; color: string }> = [
      {
        text: 'probe',
        x: xToPx(box, this.state.probeX(), length),
        color: COLORS.probe,
      },
    ];
    if (this.state.twoSection()) {
      labels.push({
        text: 'transition',
        x: xToPx(box, this.state.params().transitionX, length),
        color: COLORS.transitionPoint,
      });
    }
    this.drawResolvedLabels(ctx, labels, box, box.pad.top - 6);
  }

  private drawResolvedLabels(
    ctx: CanvasRenderingContext2D,
    labels: Array<{ text: string; x: number; color: string }>,
    box: PlotBox,
    y: number,
  ): void {
    ctx.font = '10px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const gap = 8;
    const minX = box.pad.left;
    const maxX = box.pad.left + box.plotWidth;
    const placed = labels
      .map((label) => ({ ...label, width: ctx.measureText(label.text).width }))
      .sort((a, b) => a.x - b.x);

    for (const label of placed) {
      const half = label.width / 2;
      label.x = Math.min(maxX - half, Math.max(minX + half, label.x));
    }
    for (let i = 1; i < placed.length; i++) {
      const prev = placed[i - 1];
      const curr = placed[i];
      if (!prev || !curr) continue;
      const overlap = prev.x + prev.width / 2 + gap - (curr.x - curr.width / 2);
      if (overlap > 0) curr.x += overlap;
    }
    const last = placed[placed.length - 1];
    if (last) {
      const overflow = last.x + last.width / 2 - maxX;
      if (overflow > 0) {
        for (const label of placed) label.x -= overflow;
      }
    }
    const first = placed[0];
    if (first) {
      const underflow = minX - (first.x - first.width / 2);
      if (underflow > 0) {
        for (const label of placed) label.x += underflow;
      }
    }

    for (const label of placed) {
      ctx.fillStyle = label.color;
      ctx.fillText(label.text, label.x, y);
    }
  }

  private drawYLabel(
    ctx: CanvasRenderingContext2D,
    box: PlotBox,
    showV: boolean,
    showI: boolean,
  ): void {
    const current = this.state.currentScaleLabel();
    const label = showV && showI ? `V, ${current}` : showV ? 'V' : current;
    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, box.pad.left - 8, box.pad.top - 6);
  }
}

function gridTicks(yMax: number, amplitude: number): number[] {
  if (yMax <= amplitude * 2.5) return [-2, -1, 0, 1, 2].map((n) => n * amplitude);
  const step = yMax > 10 ? 4 : yMax > 5 ? 2 : 1;
  const ticks: number[] = [];
  for (let value = 0; value <= yMax + 1e-9; value += step) {
    ticks.push(value);
    if (value !== 0) ticks.unshift(-value);
  }
  return ticks;
}
