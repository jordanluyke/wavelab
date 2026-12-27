/** Shared canvas helpers for HiDPI drawing. Coordinates are CSS pixels. */

export interface PlotPad {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PlotBox {
  width: number;
  height: number;
  pad: PlotPad;
  plotWidth: number;
  plotHeight: number;
}

export const COLORS = {
  bg: '#08131c',
  grid: '#1b3142',
  axis: '#8ea0b5',
  text: '#d5e2ef',
  muted: '#8ea0b5',
  incident: '#4ea1ff',
  reflected: '#ff6d6d',
  total: '#3ee0a0',
  power: '#f5c451',
  probe: '#f8fafc',
  node: '#f8fafc',
  antinode: '#f5c451',
  transitionPoint: '#c4b5fd',
  secondSection: 'rgba(245, 196, 81, 0.07)',
  firstSection: 'rgba(78, 161, 255, 0.05)',
} as const;

export function prepareCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const cssWidth = Math.max(1, rect.width);
  const cssHeight = Math.max(1, rect.height);
  const pixelWidth = Math.round(cssWidth * dpr);
  const pixelHeight = Math.round(cssHeight * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function plotBox(canvas: HTMLCanvasElement, pad: PlotPad): PlotBox {
  const width = canvas.getBoundingClientRect().width;
  const height = canvas.getBoundingClientRect().height;
  return {
    width,
    height,
    pad,
    plotWidth: Math.max(1, width - pad.left - pad.right),
    plotHeight: Math.max(1, height - pad.top - pad.bottom),
  };
}

export function xToPx(box: PlotBox, x: number, length: number): number {
  return box.pad.left + (x / length) * box.plotWidth;
}

export function yToPx(box: PlotBox, y: number, yMax: number): number {
  const mid = box.pad.top + box.plotHeight / 2;
  return mid - (y / yMax) * (box.plotHeight / 2);
}

export function drawFrame(ctx: CanvasRenderingContext2D, box: PlotBox): void {
  ctx.clearRect(0, 0, box.width, box.height);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, box.width, box.height);
}

export function drawHorizontalGrid(
  ctx: CanvasRenderingContext2D,
  box: PlotBox,
  yMax: number,
  ticks: number[],
): void {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.fillStyle = COLORS.muted;
  ctx.font = '11px "DM Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (const tick of ticks) {
    const y = yToPx(box, tick, yMax);
    ctx.beginPath();
    ctx.moveTo(box.pad.left, y);
    ctx.lineTo(box.pad.left + box.plotWidth, y);
    ctx.stroke();
    ctx.fillText(formatTick(tick), box.pad.left - 8, y);
  }
}

export function formatTick(tick: number): string {
  if (Math.abs(tick) < 1e-9) return '0';
  return Number.isInteger(tick) ? String(tick) : tick.toFixed(1);
}

export function strokePolyline(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number }>,
  color: string,
  width: number,
  dash: number[] = [],
): void {
  if (points.length === 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  const first = points[0];
  if (!first) return;
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i++) {
    const point = points[i];
    if (!point) continue;
    ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();
  ctx.restore();
}
