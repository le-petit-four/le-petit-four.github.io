import { formatNumber, type ScientificNotationOptions } from './numberFormatter';

export function drawGridAndAxes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  scaleX: number,
  scaleY: number,
  originX: number,
  originY: number,
  formattingOptions?: ScientificNotationOptions
) {
  const mapX = (x: number) => originX + x * scaleX;
  const mapY = (y: number) => originY - y * scaleY;

  const rangeX = maxX - minX;

  // Find a nice step size 2x denser (1, 2, 5, 10, etc.)
  const magnitude = Math.pow(10, Math.floor(Math.log10(rangeX / 10)));
  let step = magnitude;
  if (rangeX / step > 40) step *= 5;
  else if (rangeX / step > 20) step *= 2;

  // Draw Grid and Labels
  ctx.font = '12px var(--font-sans)';
  ctx.fillStyle = '#9ca3af'; // text-secondary
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // Minor grid lines
  ctx.strokeStyle = '#2e3340'; // border
  ctx.lineWidth = 1;
  ctx.beginPath();

  // Vertical grid lines (X-axis ticks)
  const startX = Math.floor(minX / step) * step;
  for (let x = startX; x <= maxX; x += step) {
    if (Math.abs(x) < 1e-10) continue; // Skip 0 (drawn as axis)
    const px = mapX(x);
    ctx.moveTo(px, 0);
    ctx.lineTo(px, height);

    // Draw label near X axis
    const yAxisPx = mapY(0);
    const labelY = (yAxisPx > 0 && yAxisPx < height - 20) ? yAxisPx + 5 : height - 20;
    ctx.fillText(formatNumber(x, formattingOptions), px, labelY);
  }

  // Horizontal grid lines (Y-axis ticks)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const startY = Math.floor(minY / step) * step;
  for (let y = startY; y <= maxY; y += step) {
    if (Math.abs(y) < 1e-10) continue;
    const py = mapY(y);
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);

    // Draw label near Y axis
    const xAxisPx = mapX(0);
    const labelX = (xAxisPx > 30 && xAxisPx < width) ? xAxisPx - 8 : 30;
    ctx.fillText(formatNumber(y, formattingOptions), labelX, py);
  }
  ctx.stroke();

  // Draw Main Axes
  ctx.strokeStyle = '#6b7280'; // slightly lighter than grid
  ctx.lineWidth = 2;
  ctx.beginPath();

  // X axis
  const y0 = mapY(0);
  if (y0 >= 0 && y0 <= height) {
    ctx.moveTo(0, y0);
    ctx.lineTo(width, y0);
  }

  // Y axis
  const x0 = mapX(0);
  if (x0 >= 0 && x0 <= width) {
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0, height);
  }
  ctx.stroke();

  // Draw origin label if visible
  if (x0 >= 0 && x0 <= width && y0 >= 0 && y0 <= height) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('0', x0 - 4, y0 + 4);
  }
}
