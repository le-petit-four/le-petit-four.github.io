export function drawVector(ctx: CanvasRenderingContext2D, vx: number, vy: number, scaleX: number, scaleY: number, originX: number, originY: number, color: string) {
  const endX = originX + vx * scaleX;
  const endY = originY - vy * scaleY;

  ctx.beginPath();
  ctx.moveTo(originX, originY);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Draw arrow head
  const angle = Math.atan2(-(endY - originY), endX - originX);
  const headlen = 10;
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - headlen * Math.cos(angle - Math.PI / 6), endY + headlen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(endX - headlen * Math.cos(angle + Math.PI / 6), endY + headlen * Math.sin(angle + Math.PI / 6));
  ctx.lineTo(endX, endY);
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawVectorField(ctx: CanvasRenderingContext2D, compiled: any, scaleX: number, scaleY: number, originX: number, originY: number, minX: number, maxX: number, minY: number, maxY: number, color: string) {
  // Density: evaluate at integer coordinates
  const step = 1;
  const vecScale = 0.3; // scale vectors down so they don't overlap too much

  for (let x = Math.floor(minX); x <= Math.ceil(maxX); x += step) {
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y += step) {
      try {
        const rawVal = compiled.evaluate({ x, y, e: Math.E, pi: Math.PI });
        const val = rawVal && rawVal.toArray ? rawVal.toArray() : rawVal;

        if (Array.isArray(val) && val.length === 2 && typeof val[0] === 'number') {
          const vx = val[0] * vecScale;
          const vy = val[1] * vecScale;

          const startX = originX + x * scaleX;
          const startY = originY - y * scaleY;
          const endX = startX + vx * scaleX;
          const endY = startY - vy * scaleY;

          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.stroke();

          // Arrow head
          const angle = Math.atan2(-(endY - startY), endX - startX);
          const headlen = 6;
          ctx.beginPath();
          ctx.moveTo(endX, endY);
          ctx.lineTo(endX - headlen * Math.cos(angle - Math.PI / 6), endY + headlen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(endX - headlen * Math.cos(angle + Math.PI / 6), endY + headlen * Math.sin(angle + Math.PI / 6));
          ctx.fillStyle = color;
          ctx.fill();
        }
      } catch(e) {
        // quiet fail on points that can't be evaluated
      }
    }
  }
}

export function drawTransformedGrid(ctx: CanvasRenderingContext2D, matrix: number[][], scaleX: number, scaleY: number, originX: number, originY: number, minX: number, maxX: number, minY: number, maxY: number, color: string) {
  const m11 = matrix[0][0];
  const m12 = matrix[0][1];
  const m21 = matrix[1][0];
  const m22 = matrix[1][1];

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.5;

  const transformPoint = (x: number, y: number) => {
    const nx = m11 * x + m12 * y;
    const ny = m21 * x + m22 * y;
    return {
      cx: originX + nx * scaleX,
      cy: originY - ny * scaleY
    };
  };

  // Draw grid lines
  const step = 1;
  const extent = Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY)) * 2;

  // Transformed vertical lines (x = c)
  for (let x = -extent; x <= extent; x += step) {
    const p1 = transformPoint(x, -extent);
    const p2 = transformPoint(x, extent);
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
    ctx.stroke();
  }

  // Transformed horizontal lines (y = c)
  for (let y = -extent; y <= extent; y += step) {
    const p1 = transformPoint(-extent, y);
    const p2 = transformPoint(extent, y);
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
    ctx.stroke();
  }

  // Highlight transformed axes
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.5;

  // Transformed X axis
  let p1 = transformPoint(-extent, 0);
  let p2 = transformPoint(extent, 0);
  ctx.beginPath(); ctx.moveTo(p1.cx, p1.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();

  // Transformed Y axis
  p1 = transformPoint(0, -extent);
  p2 = transformPoint(0, extent);
  ctx.beginPath(); ctx.moveTo(p1.cx, p1.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();
}

export function plotExplicitY(ctx: CanvasRenderingContext2D, compiled: any, width: number, height: number, minX: number, maxX: number, mapY: (y: number) => number) {
  const step = 2; // Step by 2 pixels
  let lastPy = 0;
  let first = true;
  for (let px = 0; px <= width; px += step) {
    const mathX = minX + (px / width) * (maxX - minX);
    try {
      const mathY = compiled.evaluate({ x: mathX, e: Math.E, pi: Math.PI });
      if (typeof mathY === 'number' && !isNaN(mathY) && isFinite(mathY)) {
        const py = mapY(mathY);
        if (first) {
          ctx.moveTo(px, py);
          first = false;
        } else {
          if (Math.abs(py - lastPy) > height / 2) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        lastPy = py;
      } else {
        first = true;
      }
    } catch (e) {
      first = true;
    }
  }
}

export function plotExplicitX(ctx: CanvasRenderingContext2D, compiled: any, width: number, height: number, minY: number, maxY: number, scaleX: number, originX: number) {
  const step = 2; // Step by 2 pixels
  let lastPx = 0;
  let first = true;
  for (let py = 0; py <= height; py += step) {
    const mathY = maxY - (py / height) * (maxY - minY);
    try {
      const mathX = compiled.evaluate({ y: mathY, e: Math.E, pi: Math.PI });
      if (typeof mathX === 'number' && !isNaN(mathX) && isFinite(mathX)) {
        const px = originX + mathX * scaleX;
        if (first) {
          ctx.moveTo(px, py);
          first = false;
        } else {
          if (Math.abs(px - lastPx) > width / 2) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        lastPx = px;
      } else {
        first = true;
      }
    } catch (e) {
      first = true;
    }
  }
}

export function plotImplicit(ctx: CanvasRenderingContext2D, compiled: any, width: number, height: number, minX: number, maxX: number, minY: number, maxY: number) {
  // Marching Squares Algorithm
  const res = 4; // grid resolution in pixels
  const cols = Math.ceil(width / res);
  const rows = Math.ceil(height / res);

  // Cache values to avoid re-evaluating the same points
  const values = new Float32Array((cols + 1) * (rows + 1));

  for (let r = 0; r <= rows; r++) {
    const py = r * res;
    const mathY = maxY - (py / height) * (maxY - minY);
    for (let c = 0; c <= cols; c++) {
      const px = c * res;
      const mathX = minX + (px / width) * (maxX - minX);
      try {
        const val = compiled.evaluate({ x: mathX, y: mathY, e: Math.E, pi: Math.PI });
        values[r * (cols + 1) + c] = (typeof val === 'number') ? val : NaN;
      } catch (e) {
        values[r * (cols + 1) + c] = NaN;
      }
    }
  }

  // March through squares
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tl = values[r * (cols + 1) + c];
      const tr = values[r * (cols + 1) + c + 1];
      const bl = values[(r + 1) * (cols + 1) + c];
      const br = values[(r + 1) * (cols + 1) + c + 1];

      if (isNaN(tl) || isNaN(tr) || isNaN(bl) || isNaN(br)) continue;

      // Determine state (0-15)
      let state = 0;
      if (tl > 0) state |= 8;
      if (tr > 0) state |= 4;
      if (br > 0) state |= 2;
      if (bl > 0) state |= 1;

      if (state === 0 || state === 15) continue; // No crossing

      // Linear interpolation function
      const lerp = (v1: number, v2: number) => {
        if (v1 === v2) return 0.5;
        return v1 / (v1 - v2);
      };

      const px = c * res;
      const py = r * res;

      // Edge coordinates
      const topX = px + res * lerp(tl, tr);
      const topY = py;

      const rightX = px + res;
      const rightY = py + res * lerp(tr, br);

      const bottomX = px + res * lerp(bl, br);
      const bottomY = py + res;

      const leftX = px;
      const leftY = py + res * lerp(tl, bl);

      // Draw lines based on state
      switch (state) {
        case 1:  ctx.moveTo(leftX, leftY); ctx.lineTo(bottomX, bottomY); break;
        case 2:  ctx.moveTo(bottomX, bottomY); ctx.lineTo(rightX, rightY); break;
        case 3:  ctx.moveTo(leftX, leftY); ctx.lineTo(rightX, rightY); break;
        case 4:  ctx.moveTo(topX, topY); ctx.lineTo(rightX, rightY); break;
        case 5:  ctx.moveTo(leftX, leftY); ctx.lineTo(topX, topY); ctx.moveTo(bottomX, bottomY); ctx.lineTo(rightX, rightY); break; // Saddle
        case 6:  ctx.moveTo(topX, topY); ctx.lineTo(bottomX, bottomY); break;
        case 7:  ctx.moveTo(leftX, leftY); ctx.lineTo(topX, topY); break;
        case 8:  ctx.moveTo(leftX, leftY); ctx.lineTo(topX, topY); break;
        case 9:  ctx.moveTo(topX, topY); ctx.lineTo(bottomX, bottomY); break;
        case 10: ctx.moveTo(leftX, leftY); ctx.lineTo(bottomX, bottomY); ctx.moveTo(topX, topY); ctx.lineTo(rightX, rightY); break; // Saddle
        case 11: ctx.moveTo(topX, topY); ctx.lineTo(rightX, rightY); break;
        case 12: ctx.moveTo(leftX, leftY); ctx.lineTo(rightX, rightY); break;
        case 13: ctx.moveTo(bottomX, bottomY); ctx.lineTo(rightX, rightY); break;
        case 14: ctx.moveTo(leftX, leftY); ctx.lineTo(bottomX, bottomY); break;
      }
    }
  }
}
