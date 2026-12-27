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
  plotBox,
  prepareCanvas,
  strokePolyline,
  xToPx,
  yToPx,
  type PlotBox,
} from '@/app/lib/canvas';
import { peakField } from '@/app/lib/waves';
import { Term } from '@/app/shared/term/term';

const POWER_PAD = { left: 44, right: 12, top: 22, bottom: 28 };
const SCOPE_PAD = { left: 44, right: 12, top: 22, bottom: 28 };
const LISSAJOUS_PAD = { left: 36, right: 16, top: 22, bottom: 28 };
const LINE_SAMPLES = 320;
const HISTORY = 360;

interface HistoryPoint {
  t: number;
  v: number;
  i: number;
}

@Component({
  selector: 'app-insight-plots',
  imports: [Term],
  templateUrl: './insight-plots.html',
  styleUrl: './insight-plots.scss',
})
export class InsightPlots {
  protected readonly state = inject(LabState);

  private readonly powerCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('powerCanvas');
  private readonly scopeCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('scopeCanvas');
  private readonly lissajousCanvas =
    viewChild.required<ElementRef<HTMLCanvasElement>>('lissajousCanvas');
  private readonly clock = inject(WaveClock);
  private readonly destroyRef = inject(DestroyRef);
  private readonly history: HistoryPoint[] = [];
  private lastHistoryTime = Number.NEGATIVE_INFINITY;
  private historyKey = '';

  constructor() {
    afterNextRender(() => {
      const stop = this.clock.subscribe((time, phase) => this.paint(time, phase));
      this.destroyRef.onDestroy(stop);
    });
  }

  private paint(time: number, phase: number): void {
    this.record(time, phase);
    this.paintPower(phase);
    this.paintScope();
    this.paintLissajous();
  }

  private record(time: number, phase: number): void {
    const params = this.state.params();
    const key = `${params.topology}:${params.gammaMag}:${params.gammaPhase}:${params.z2}:${params.transitionX}:${this.state.wavesOnLine()}:${this.state.probeX()}`;
    if (key !== this.historyKey) {
      this.history.length = 0;
      this.historyKey = key;
      this.lastHistoryTime = Number.NEGATIVE_INFINITY;
    }
    if (time === this.lastHistoryTime) return;
    const sample = this.state.line().sample(this.state.probeX(), this.timeFromPhase(phase));
    this.history.push({ t: time, v: sample.totalV, i: sample.totalI * this.state.params().z0 });
    if (this.history.length > HISTORY) this.history.shift();
    this.lastHistoryTime = time;
  }

  private timeFromPhase(phase: number): number {
    return phase / this.state.metrics().omega;
  }

  private paintPower(phase: number): void {
    const canvas = this.powerCanvas().nativeElement;
    const ctx = prepareCanvas(canvas);
    if (!ctx) return;
    const box = plotBox(canvas, POWER_PAD);
    const params = this.state.params();
    const line = this.state.line();
    const time = this.timeFromPhase(phase);
    const peak = peakField(line);
    const yMax =
      Math.max(
        0.4,
        peak.voltage * peak.current,
        (params.amplitude * params.amplitude) / params.z0,
      ) * 2.2;

    drawFrame(ctx, box);
    this.drawZero(ctx, box, yMax);
    this.drawAxisEnds(ctx, box, '0', 'L');

    const instant: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= LINE_SAMPLES; i++) {
      const x = (params.length * i) / LINE_SAMPLES;
      instant.push({
        x: xToPx(box, x, params.length),
        y: yToPx(box, line.sample(x, time).power, yMax),
      });
    }
    strokePolyline(ctx, instant, COLORS.power, 2);

    const avgY = yToPx(box, line.averagePower(), yMax);
    ctx.save();
    ctx.strokeStyle = COLORS.total;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(box.pad.left, avgY);
    ctx.lineTo(box.pad.left + box.plotWidth, avgY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('p = v·i', box.pad.left, 12);
    ctx.fillStyle = COLORS.total;
    ctx.fillText(`avg ${line.averagePower().toFixed(2)}`, box.pad.left + 64, 12);
  }

  private paintScope(): void {
    const canvas = this.scopeCanvas().nativeElement;
    const ctx = prepareCanvas(canvas);
    if (!ctx) return;
    const box = plotBox(canvas, SCOPE_PAD);
    const yMax = this.scopeLimit();
    drawFrame(ctx, box);
    this.drawZero(ctx, box, yMax);
    this.drawAxisEnds(ctx, box, 'earlier', 'now');

    if (this.history.length < 2) return;
    const t0 = this.history[0]?.t ?? 0;
    const t1 = this.history[this.history.length - 1]?.t ?? 1;
    const span = Math.max(1e-3, t1 - t0);
    const showV = this.state.traces() !== 'current';
    const showI = this.state.traces() !== 'voltage';

    if (showV) {
      strokePolyline(
        ctx,
        this.history.map((point) => ({
          x: box.pad.left + ((point.t - t0) / span) * box.plotWidth,
          y: yToPx(box, point.v, yMax),
        })),
        COLORS.total,
        2,
      );
    }
    if (showI) {
      strokePolyline(
        ctx,
        this.history.map((point) => ({
          x: box.pad.left + ((point.t - t0) / span) * box.plotWidth,
          y: yToPx(box, point.i, yMax),
        })),
        COLORS.incident,
        1.8,
        [5, 4],
      );
    }

    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`V solid,  ${this.state.currentScaleLabel()} dashed`, box.pad.left, 12);
  }

  private paintLissajous(): void {
    const canvas = this.lissajousCanvas().nativeElement;
    const ctx = prepareCanvas(canvas);
    if (!ctx) return;
    const box = plotBox(canvas, LISSAJOUS_PAD);
    const limit = this.scopeLimit();
    drawFrame(ctx, box);

    // Equal pixels-per-unit on both axes, so 90° with equal V and I amplitudes
    // draws a circle rather than an ellipse stretched by the canvas shape.
    const size = Math.min(box.plotWidth, box.plotHeight);
    const left = box.pad.left + (box.plotWidth - size) / 2;
    const top = box.pad.top + (box.plotHeight - size) / 2;
    const cx = left + size / 2;
    const cy = top + size / 2;
    const scale = size / 2 / limit;

    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(left, cy);
    ctx.lineTo(left + size, cy);
    ctx.moveTo(cx, top);
    ctx.lineTo(cx, top + size);
    ctx.stroke();

    const points = this.history.map((point) => ({
      x: cx + point.i * scale,
      y: cy - point.v * scale,
    }));
    strokePolyline(ctx, points, COLORS.total, 1.8);

    const last = this.history[this.history.length - 1];
    if (last) {
      ctx.fillStyle = COLORS.power;
      ctx.beginPath();
      ctx.arc(cx + last.i * scale, cy - last.v * scale, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.state.currentScaleLabel(), cx, box.height - 10);
    ctx.save();
    ctx.translate(12, cy);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('V', 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.fillText(`∠VI ${this.state.viPhaseLabel()}`, box.pad.left, 12);
  }

  private scopeLimit(): number {
    const params = this.state.params();
    const peak = this.state.peak();
    let historyPeak = 0;
    for (const point of this.history) {
      historyPeak = Math.max(historyPeak, Math.abs(point.v), Math.abs(point.i));
    }
    return Math.max(
      0.6,
      params.amplitude * 2.35,
      peak.voltage * 1.15,
      peak.current * params.z0 * 1.15,
      historyPeak * 1.15,
    );
  }

  private drawZero(ctx: CanvasRenderingContext2D, box: PlotBox, yMax: number): void {
    const y = yToPx(box, 0, yMax);
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(box.pad.left, y);
    ctx.lineTo(box.pad.left + box.plotWidth, y);
    ctx.stroke();
  }

  private drawAxisEnds(
    ctx: CanvasRenderingContext2D,
    box: PlotBox,
    start: string,
    end: string,
  ): void {
    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(start, box.pad.left, box.height - 10);
    ctx.fillText(end, box.pad.left + box.plotWidth, box.height - 10);
  }
}
