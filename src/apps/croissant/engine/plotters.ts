function drawBasisVector(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  scaleX: number,
  scaleY: number,
  originX: number,
  originY: number,
  color: string,
  label: string
) {
  const endX = originX + vx * scaleX;
  const endY = originY - vy * scaleY;

  ctx.globalAlpha = 1.0;
  ctx.beginPath();
  ctx.moveTo(originX, originY);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Arrow head
  const angle = Math.atan2(-(endY - originY), endX - originX);
  const headlen = 10;
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - headlen * Math.cos(angle - Math.PI / 6), endY + headlen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(endX - headlen * Math.cos(angle + Math.PI / 6), endY + headlen * Math.sin(angle + Math.PI / 6));
  ctx.fillStyle = color;
  ctx.fill();

  // Label
  ctx.fillStyle = color;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(label, endX + 8, endY - 8);
}

export function drawTransformedGrid(
  ctx: CanvasRenderingContext2D,
  matrix: number[][],
  scaleX: number,
  scaleY: number,
  originX: number,
  originY: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  color: string,
  gridStep: number = 1,
  options?: {
    gridOpacity?: number;
    subdivisions?: 'normal' | 'dense' | 'sparse';
    showBasisVectors?: boolean;
  }
) {
  const m11 = matrix[0][0];
  const m12 = matrix[0][1];
  const m21 = matrix[1][0];
  const m22 = matrix[1][1];

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = options?.gridOpacity ?? 0.5;

  const subMult = options?.subdivisions === 'dense' ? 0.5 : options?.subdivisions === 'sparse' ? 2.0 : 1.0;
  const step = Math.max(0.1, (gridStep > 0 ? gridStep : 1) * subMult);

  const transformPoint = (x: number, y: number) => {
    const nx = m11 * x + m12 * y;
    const ny = m21 * x + m22 * y;
    return {
      cx: originX + nx * scaleX,
      cy: originY - ny * scaleY
    };
  };

  // Draw grid lines matching viewport gridStep scale
  const maxVal = Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY)) * 2;
  const extent = Math.ceil(maxVal / step) * step;
  const count = Math.round(extent / step);

  // Transformed vertical lines (x = c)
  for (let i = -count; i <= count; i++) {
    const x = i * step;
    const p1 = transformPoint(x, -extent);
    const p2 = transformPoint(x, extent);
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
    ctx.stroke();
  }

  // Transformed horizontal lines (y = c)
  for (let i = -count; i <= count; i++) {
    const y = i * step;
    const p1 = transformPoint(-extent, y);
    const p2 = transformPoint(extent, y);
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
    ctx.stroke();
  }

  // Highlight transformed axes
  ctx.globalAlpha = Math.min(1.0, (options?.gridOpacity ?? 0.5) * 1.6);
  ctx.lineWidth = 2.5;

  // Transformed X axis
  let p1 = transformPoint(-extent, 0);
  let p2 = transformPoint(extent, 0);
  ctx.beginPath(); ctx.moveTo(p1.cx, p1.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();

  // Transformed Y axis
  p1 = transformPoint(0, -extent);
  p2 = transformPoint(0, extent);
  ctx.beginPath(); ctx.moveTo(p1.cx, p1.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();

  // Draw Basis Vectors i-hat (transformed (1,0)) and j-hat (transformed (0,1))
  if (options?.showBasisVectors) {
    drawBasisVector(ctx, m11, m21, scaleX, scaleY, originX, originY, '#5e9c3a', 'î'); // Pistache i-hat
    drawBasisVector(ctx, m12, m22, scaleX, scaleY, originX, originY, '#7c5cc4', 'ĵ'); // Lavande j-hat
  }
}

export function plotExplicitY(
  ctx: CanvasRenderingContext2D,
  compiled: any,
  width: number,
  height: number,
  minX: number,
  maxX: number,
  mapY: (y: number) => number,
  domainConstraints?: { forbiddenVar?: string; forbiddenValue?: number }[],
  /** holeFill: the canvas background color, so domain holes read as open circles in every theme. */
  holeStyle: { holeFill?: string; pixelRatio?: number } = {}
) {
  const holeFill = holeStyle.holeFill ?? '#fbf5ea';
  const pixelRatio = holeStyle.pixelRatio ?? 1;
  const points: { px: number; py: number; mathX: number; mathY: number; valid: boolean }[] = [];
  const domainHoles: { px: number; py: number }[] = [];
  const maxDepth = 6;
  const pixelTolerance = 0.5;

  const evalMath = (mathX: number) => {
    // Check if mathX is at a domain constraint hole
    if (domainConstraints && domainConstraints.length > 0) {
      for (const c of domainConstraints) {
        if (c.forbiddenValue !== undefined && Math.abs(mathX - c.forbiddenValue) < 1e-4) {
          return NaN;
        }
      }
    }
    try {
      const val = compiled.evaluate({ x: mathX, e: Math.E, pi: Math.PI, tau: 2 * Math.PI });
      if (typeof val === 'number' && !isNaN(val) && isFinite(val)) return val;
    } catch {
      // ignore
    }
    return NaN;
  };

  const getPx = (mathX: number) => (mathX - minX) / (maxX - minX) * width;

  const sample = (x0: number, y0: number, px0: number, py0: number, x1: number, y1: number, px1: number, py1: number, depth: number) => {
    if (depth >= maxDepth) {
      points.push({ px: px1, py: py1, mathX: x1, mathY: y1, valid: !isNaN(y1) });
      return;
    }

    const midX = (x0 + x1) / 2;
    const midY = evalMath(midX);
    const midPx = getPx(midX);
    const midPy = isNaN(midY) ? NaN : mapY(midY);

    if (isNaN(y0) || isNaN(y1) || isNaN(midY)) {
      sample(x0, y0, px0, py0, midX, midY, midPx, midPy, depth + 1);
      sample(midX, midY, midPx, midPy, x1, y1, px1, py1, depth + 1);
      return;
    }

    const dx = px1 - px0;
    const dy = py1 - py0;
    const baseLen = Math.sqrt(dx * dx + dy * dy);

    let dist = 0;
    if (baseLen > 0) {
      const area = Math.abs(px0 * (py1 - midPy) + px1 * (midPy - py0) + midPx * (py0 - py1));
      dist = area / baseLen;
    }

    if (dist > pixelTolerance) {
      sample(x0, y0, px0, py0, midX, midY, midPx, midPy, depth + 1);
      sample(midX, midY, midPx, midPy, x1, y1, px1, py1, depth + 1);
    } else {
      points.push({ px: midPx, py: midPy, mathX: midX, mathY: midY, valid: true });
      points.push({ px: px1, py: py1, mathX: x1, mathY: y1, valid: true });
    }
  };

  const initialSteps = Math.max(10, Math.floor(width / 5)); // Initial coarse grid
  let prevX = minX;
  let prevY = evalMath(prevX);
  let prevPx = getPx(prevX);
  let prevPy = isNaN(prevY) ? NaN : mapY(prevY);

  points.push({ px: prevPx, py: prevPy, mathX: prevX, mathY: prevY, valid: !isNaN(prevY) });

  for (let i = 1; i <= initialSteps; i++) {
    const nextX = minX + (i / initialSteps) * (maxX - minX);
    const nextY = evalMath(nextX);
    const nextPx = getPx(nextX);
    const nextPy = isNaN(nextY) ? NaN : mapY(nextY);

    sample(prevX, prevY, prevPx, prevPy, nextX, nextY, nextPx, nextPy, 0);

    prevX = nextX;
    prevY = nextY;
    prevPx = nextPx;
    prevPy = nextPy;
  }

  // Detect domain restriction hole coordinates for rendering open circle markers
  if (domainConstraints && domainConstraints.length > 0) {
    for (const c of domainConstraints) {
      if (c.forbiddenValue !== undefined && c.forbiddenValue >= minX && c.forbiddenValue <= maxX) {
        const holeX = c.forbiddenValue;
        // Limit point evaluation near hole. Sample outside evalMath's 1e-4
        // exclusion band: at exactly +/-1e-4, rounding (1 + 1e-4 - 1 < 1e-4)
        // put both samples inside it and no hole was ever drawn.
        const leftY = evalMath(holeX - 2e-4);
        const rightY = evalMath(holeX + 2e-4);
        const limitY = !isNaN(leftY) ? leftY : !isNaN(rightY) ? rightY : NaN;
        if (!isNaN(limitY)) {
          domainHoles.push({ px: getPx(holeX), py: mapY(limitY) });
        }
      }
    }
  }

  // Render line segments
  let first = true;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!pt.valid || !Number.isFinite(pt.px) || !Number.isFinite(pt.py)) {
      first = true;
      continue;
    }

    if (first) {
      ctx.moveTo(pt.px, pt.py);
      first = false;
    } else {
      const prevPt = points[i - 1];
      const dy = pt.py - prevPt.py;
      const mathProduct = pt.mathY * prevPt.mathY;
      const isAsymptote = mathProduct < 0 && Math.abs(dy) > height * 0.4;

      if (isAsymptote) {
        ctx.moveTo(pt.px, pt.py); // Break line at vertical asymptote
      } else {
        ctx.lineTo(pt.px, pt.py);
      }
    }
  }

  // Draw open circle markers at domain holes
  if (domainHoles.length > 0) {
    ctx.stroke(); // Flush current line stroke
    const prevStrokeStyle = ctx.strokeStyle;

    for (const hole of domainHoles) {
      if (!Number.isFinite(hole.px) || !Number.isFinite(hole.py)) continue;
      ctx.beginPath();
      ctx.arc(hole.px, hole.py, 4.5 * pixelRatio, 0, Math.PI * 2);
      ctx.fillStyle = holeFill; // Match the canvas background
      ctx.fill();
      ctx.lineWidth = 2.5 * pixelRatio;
      ctx.strokeStyle = prevStrokeStyle;
      ctx.stroke();
    }
  }
}

export function plotExplicitX(ctx: CanvasRenderingContext2D, compiled: any, width: number, height: number, minY: number, maxY: number, scaleX: number, originX: number) {
  const points: { px: number; py: number; mathX: number; valid: boolean }[] = [];
  const maxDepth = 6;
  const pixelTolerance = 0.5;

  const evalMath = (mathY: number) => {
    try {
      const val = compiled.evaluate({ y: mathY, e: Math.E, pi: Math.PI, tau: 2 * Math.PI });
      if (typeof val === 'number' && !isNaN(val) && isFinite(val)) return val;
    } catch {
      // ignore
    }
    return NaN;
  };

  const getPy = (mathY: number) => height - ((mathY - minY) / (maxY - minY) * height);
  const getPx = (mathX: number) => originX + mathX * scaleX;

  const sample = (y0: number, x0: number, py0: number, px0: number, y1: number, x1: number, py1: number, px1: number, depth: number) => {
    if (depth >= maxDepth) {
      points.push({ px: px1, py: py1, mathX: x1, valid: !isNaN(x1) });
      return;
    }

    const midY = (y0 + y1) / 2;
    const midX = evalMath(midY);
    const midPy = getPy(midY);
    const midPx = isNaN(midX) ? NaN : getPx(midX);

    if (isNaN(x0) || isNaN(x1) || isNaN(midX)) {
      sample(y0, x0, py0, px0, midY, midX, midPy, midPx, depth + 1);
      sample(midY, midX, midPy, midPx, y1, x1, py1, px1, depth + 1);
      return;
    }

    const dx = px1 - px0;
    const dy = py1 - py0;
    const baseLen = Math.sqrt(dx * dx + dy * dy);

    let dist = 0;
    if (baseLen > 0) {
      const area = Math.abs(px0 * (py1 - midPy) + px1 * (midPy - py0) + midPx * (py0 - py1));
      dist = area / baseLen;
    }

    if (dist > pixelTolerance) {
      sample(y0, x0, py0, px0, midY, midX, midPy, midPx, depth + 1);
      sample(midY, midX, midPy, midPx, y1, x1, py1, px1, depth + 1);
    } else {
      points.push({ px: midPx, py: midPy, mathX: midX, valid: true });
      points.push({ px: px1, py: py1, mathX: x1, valid: true });
    }
  };

  const initialSteps = Math.max(10, Math.floor(height / 5)); // Initial coarse grid
  let prevY = minY;
  let prevX = evalMath(prevY);
  let prevPy = getPy(prevY);
  let prevPx = isNaN(prevX) ? NaN : getPx(prevX);

  points.push({ px: prevPx, py: prevPy, mathX: prevX, valid: !isNaN(prevX) });

  for (let i = 1; i <= initialSteps; i++) {
    const nextY = minY + (i / initialSteps) * (maxY - minY);
    const nextX = evalMath(nextY);
    const nextPy = getPy(nextY);
    const nextPx = isNaN(nextX) ? NaN : getPx(nextX);

    sample(prevY, prevX, prevPy, prevPx, nextY, nextX, nextPy, nextPx, 0);

    prevY = nextY;
    prevX = nextX;
    prevPy = nextPy;
    prevPx = nextPx;
  }

  // Render the points
  let first = true;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!pt.valid || !Number.isFinite(pt.px) || !Number.isFinite(pt.py)) {
      first = true;
      continue;
    }

    if (first) {
      ctx.moveTo(pt.px, pt.py);
      first = false;
    } else {
      const prevPt = points[i - 1];
      const dx = pt.px - prevPt.px;
      const mathProduct = pt.mathX * prevPt.mathX;
      const isAsymptote = mathProduct < 0 && Math.abs(dx) > width * 0.4;

      if (isAsymptote) {
        ctx.moveTo(pt.px, pt.py); // Break the line at horizontal asymptote
      } else {
        ctx.lineTo(pt.px, pt.py);
      }
    }
  }
}

