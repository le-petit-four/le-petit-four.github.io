import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { ZoomIn, ZoomOut, Home } from 'lucide-react';
import { compile } from 'mathjs';
import type { ExpressionItem } from '../hooks/useExpressions';
import { parseExpression } from '../engine/evaluator';
import { compileToGLSL, generateFragmentShader } from '../engine/glsl-compiler';
import { plotExplicitY, plotExplicitX, drawTransformedGrid } from '../engine/plotters';

const VS_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

function hexToRgb(hex: string): [number, number, number] {
  let hexCode = hex.replace('#', '');
  if (hexCode.length === 3) hexCode = hexCode[0] + hexCode[0] + hexCode[1] + hexCode[1] + hexCode[2] + hexCode[2];
  const num = parseInt(hexCode, 16);
  return [(num >> 16) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface WebGLGraphCanvasProps {
  expressions: ExpressionItem[];
  className?: string;
  animatingMatrixId?: string | null;
  animatingMatrixProgress?: number;
}

export default function WebGLGraphCanvas({
  expressions,
  className,
  animatingMatrixId = null,
  animatingMatrixProgress = 0
}: WebGLGraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<WebGLRenderingContext | null>(null);
  const programRef = useRef<WebGLProgram | null>(null);

  const viewMinRef = useRef({ x: -10, y: -10 });
  const viewMaxRef = useRef({ x: 10, y: 10 });
  const [renderCount, forceRender] = useState(0);

  const isDragging = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });
  const animRef = useRef<number | null>(null);

  const updateView = () => forceRender(n => n + 1);

  // Fix aspect ratio based on canvas dimensions
  const fixAspectRatio = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;

    const cx = (viewMinRef.current.x + viewMaxRef.current.x) / 2;
    const cy = (viewMinRef.current.y + viewMaxRef.current.y) / 2;
    const widthUnits = viewMaxRef.current.x - viewMinRef.current.x;
    const heightUnits = widthUnits * (h / w);

    viewMinRef.current = { x: cx - widthUnits / 2, y: cy - heightUnits / 2 };
    viewMaxRef.current = { x: cx + widthUnits / 2, y: cy + heightUnits / 2 };
    updateView();
  };

  const interruptAnimation = () => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  };

  const animateTo = (targetMin: {x: number, y: number}, targetMax: {x: number, y: number}) => {
    interruptAnimation();

    const startMin = { ...viewMinRef.current };
    const startMax = { ...viewMaxRef.current };
    const startTime = performance.now();
    const duration = 250;

    const tick = (now: number) => {
      let p = (now - startTime) / duration;
      if (p > 1) p = 1;
      const t = 1 - Math.pow(1 - p, 3);

      viewMinRef.current = {
        x: startMin.x + (targetMin.x - startMin.x) * t,
        y: startMin.y + (targetMin.y - startMin.y) * t
      };
      viewMaxRef.current = {
        x: startMax.x + (targetMax.x - startMax.x) * t,
        y: startMax.y + (targetMax.y - startMax.y) * t
      };

      updateView();

      if (p < 1) animRef.current = requestAnimationFrame(tick);
      else animRef.current = null;
    };
    animRef.current = requestAnimationFrame(tick);
  };

  // Compile WebGL Shaders and extract CPU vectors / matrices / explicit functions
  const { glslCompiled, cpuVectors, cpuMatrices, cpuExplicit } = useMemo(() => {
    const glslList: any[] = [];
    const vectorList: any[] = [];
    const matrixList: any[] = [];
    const explicitList: any[] = [];

    expressions.forEach(e => {
      if (!e.visible || e.error || !e.mathJSON) return;
      if (e.mathJSON === 'Nothing' || (Array.isArray(e.mathJSON) && (e.mathJSON.length === 0 || e.mathJSON[0] === 'Nothing'))) return;

      const parsed = parseExpression(e.mathJSON);
      if (parsed.error || !parsed.node) return;

      if (parsed.isMatrix && parsed.mathjsString) {
        try {
          const compiledEval = compile(parsed.mathjsString);
          const rawVal = compiledEval.evaluate({ x: 1, y: 1, e: Math.E, pi: Math.PI });
          const val = rawVal && rawVal.toArray ? rawVal.toArray() : rawVal;

          if (Array.isArray(val) && val.length === 2 && Array.isArray(val[0]) && val[0].length === 2) {
            matrixList.push({
              id: e.id,
              matrix: val,
              color: e.color
            });
          } else {
            vectorList.push({
              id: e.id,
              evaluate: compiledEval,
              color: e.color
            });
          }
        } catch { /* ignore invalid mathjs */ }
      } else if (parsed.plotType === 'explicit-y' || parsed.plotType === 'explicit-x') {
        try {
          const compiledEval = compile(parsed.evalString || parsed.mathjsString || '');
          explicitList.push({
            id: e.id,
            evaluate: compiledEval,
            color: e.color,
            type: parsed.plotType
          });
        } catch { }
      } else {
        try {
          const glsl = compileToGLSL(parsed.node);
          glslList.push({ id: e.id, glsl, color: hexToRgb(e.color) });
        } catch {
          // Skip unrecognized expressions
        }
      }
    });

    return { glslCompiled: glslList, cpuVectors: vectorList, cpuMatrices: matrixList, cpuExplicit: explicitList };
  }, [expressions]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl = glRef.current;
    if (!gl) {
      gl = canvas.getContext('webgl', { antialias: false });
      if (!gl) return;
      glRef.current = gl;

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
    }

    const fsSource = generateFragmentShader(glslCompiled);

    const loadShader = (type: number, source: string) => {
      if (!gl) return null;
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = loadShader(gl.VERTEX_SHADER, VS_SOURCE);
    const fs = loadShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);

    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    if (programRef.current) gl.deleteProgram(programRef.current);
    programRef.current = prog;

    const posLoc = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    updateView();
  }, [glslCompiled]);

  // Main Render Loop (WebGL + Canvas2D Overlay)
  const renderCanvas = useCallback(() => {
    const gl = glRef.current;
    const prog = programRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;

    if (!gl || !prog || !canvas || !overlay) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      overlay.width = w * dpr;
      overlay.height = h * dpr;
    }

    const { x: xMin, y: yMin } = viewMinRef.current;
    const { x: xMax, y: yMax } = viewMaxRef.current;

    // Compute dynamic grid step size (2x denser: step=1 at default [-10, 10] scope)
    const rangeX = xMax - xMin;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rangeX / 10)));
    let gridStep = magnitude;
    if (rangeX / gridStep > 40) gridStep *= 5;
    else if (rangeX / gridStep > 20) gridStep *= 2;

    // --- WebGL Render (Curves, Dynamic Grid, Axes) ---
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(1.0, 1.0, 1.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);

    const uRes = gl.getUniformLocation(prog, 'u_resolution');
    const uMin = gl.getUniformLocation(prog, 'u_viewMin');
    const uMax = gl.getUniformLocation(prog, 'u_viewMax');
    const uGridStep = gl.getUniformLocation(prog, 'u_gridStep');
    const uDpr = gl.getUniformLocation(prog, 'u_dpr');

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uMin, xMin, yMin);
    gl.uniform2f(uMax, xMax, yMax);
    if (uGridStep) gl.uniform1f(uGridStep, gridStep);
    if (uDpr) gl.uniform1f(uDpr, dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // --- Canvas2D Render (Matrix transformations, Vector Fields and Explicit Functions) ---
    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    const scaleX = overlay.width / (xMax - xMin);
    const scaleY = overlay.height / (yMax - yMin);
    const originX = -xMin * scaleX;
    const originY = yMax * scaleY;

    const mathToPxX = (mx: number) => originX + mx * scaleX;
    const mathToPxY = (my: number) => originY - my * scaleY;

    // Render Matrix Transformed Grids
    if (cpuMatrices && cpuMatrices.length > 0) {
      for (const mItem of cpuMatrices) {
        let displayMatrix = mItem.matrix;
        if (mItem.id === animatingMatrixId) {
          const t = easeInOutCubic(animatingMatrixProgress);
          displayMatrix = [
            [1 + (mItem.matrix[0][0] - 1) * t, (mItem.matrix[0][1] - 0) * t],
            [(mItem.matrix[1][0] - 0) * t, 1 + (mItem.matrix[1][1] - 1) * t]
          ];
        }
        drawTransformedGrid(ctx, displayMatrix, scaleX, scaleY, originX, originY, xMin, xMax, yMin, yMax, mItem.color);
      }
    }

    // Render Explicit Functions
    if (cpuExplicit && cpuExplicit.length > 0) {
      for (const expr of cpuExplicit) {
        ctx.strokeStyle = expr.color;
        ctx.lineWidth = 2.5 * dpr;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();

        if (expr.type === 'explicit-y') {
           plotExplicitY(ctx, expr.evaluate, overlay.width, overlay.height, xMin, xMax, mathToPxY);
        } else if (expr.type === 'explicit-x') {
           plotExplicitX(ctx, expr.evaluate, overlay.width, overlay.height, yMin, yMax, scaleX, originX);
        }
        ctx.stroke();
      }
    }

    // Render Vectors / Vector Fields
    if (cpuVectors && cpuVectors.length > 0) {
      const startX = Math.ceil(xMin);
      const endX = Math.floor(xMax);
      const startY = Math.ceil(yMin);
      const endY = Math.floor(yMax);

      for (const vec of cpuVectors) {
        ctx.strokeStyle = vec.color;
        ctx.fillStyle = vec.color;
        ctx.lineWidth = 1.5 * dpr;

        for (let x = startX; x <= endX; x++) {
          for (let y = startY; y <= endY; y++) {
            try {
              const res = vec.evaluate.evaluate({ x, y });
              const val = res?.valueOf();
              if (Array.isArray(val) && val.length >= 2) {
                const vx = Array.isArray(val[0]) ? val[0][0] : val[0];
                const vy = Array.isArray(val[1]) ? val[1][0] : val[1];
                if (typeof vx !== 'number' || typeof vy !== 'number') continue;

                const px1 = mathToPxX(x);
                const py1 = mathToPxY(y);
                const px2 = mathToPxX(x + vx);
                const py2 = mathToPxY(y + vy);

                ctx.beginPath();
                ctx.moveTo(px1, py1);
                ctx.lineTo(px2, py2);
                ctx.stroke();

                const angle = Math.atan2(py2 - py1, px2 - px1);
                const headLen = 6 * dpr;
                ctx.beginPath();
                ctx.moveTo(px2, py2);
                ctx.lineTo(px2 - headLen * Math.cos(angle - Math.PI / 6), py2 - headLen * Math.sin(angle - Math.PI / 6));
                ctx.lineTo(px2 - headLen * Math.cos(angle + Math.PI / 6), py2 - headLen * Math.sin(angle + Math.PI / 6));
                ctx.fill();
              }
            } catch { /* ignore math err */ }
          }
        }
      }
    }
  }, [cpuVectors, cpuMatrices, cpuExplicit, animatingMatrixId, animatingMatrixProgress]);

  // Hook into render loop when bounds or animations change
  useEffect(() => renderCanvas());

  // Setup Resize Observer for aspect ratio locking
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    fixAspectRatio();
    const observer = new ResizeObserver(() => {
      fixAspectRatio();
      renderCanvas();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [renderCanvas]);

  // Interactive Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    interruptAnimation();
    isDragging.current = true;
    lastMousePos.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current || !canvasRef.current) return;
    const dx = e.clientX - lastMousePos.current.x;
    const dy = e.clientY - lastMousePos.current.y;
    lastMousePos.current = { x: e.clientX, y: e.clientY };

    const w = canvasRef.current.clientWidth;
    const h = canvasRef.current.clientHeight;

    const mathDx = (dx / w) * (viewMaxRef.current.x - viewMinRef.current.x);
    const mathDy = (dy / h) * (viewMaxRef.current.y - viewMinRef.current.y);

    viewMinRef.current = { x: viewMinRef.current.x - mathDx, y: viewMinRef.current.y + mathDy };
    viewMaxRef.current = { x: viewMaxRef.current.x - mathDx, y: viewMaxRef.current.y + mathDy };
    updateView();
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDragging.current = false;
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  const handleWheel = (e: React.WheelEvent) => {
    interruptAnimation();
    if (!canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const w = canvasRef.current.clientWidth;
    const h = canvasRef.current.clientHeight;

    const mathX = viewMinRef.current.x + (mx / w) * (viewMaxRef.current.x - viewMinRef.current.x);
    const mathY = viewMaxRef.current.y - (my / h) * (viewMaxRef.current.y - viewMinRef.current.y);
    const zoom = e.deltaY > 0 ? 1.1 : 1 / 1.1;

    viewMinRef.current = {
      x: mathX - (mathX - viewMinRef.current.x) * zoom,
      y: mathY - (mathY - viewMinRef.current.y) * zoom,
    };
    viewMaxRef.current = {
      x: mathX + (viewMaxRef.current.x - mathX) * zoom,
      y: mathY + (viewMaxRef.current.y - mathY) * zoom,
    };
    updateView();
  };

  const handleZoomIn = () => {
    const cx = (viewMinRef.current.x + viewMaxRef.current.x) / 2;
    const cy = (viewMinRef.current.y + viewMaxRef.current.y) / 2;
    const zoom = 1 / 1.5;
    animateTo(
      { x: cx - (cx - viewMinRef.current.x) * zoom, y: cy - (cy - viewMinRef.current.y) * zoom },
      { x: cx + (viewMaxRef.current.x - cx) * zoom, y: cy + (viewMaxRef.current.y - cy) * zoom }
    );
  };

  const handleZoomOut = () => {
    const cx = (viewMinRef.current.x + viewMaxRef.current.x) / 2;
    const cy = (viewMinRef.current.y + viewMaxRef.current.y) / 2;
    const zoom = 1.5;
    animateTo(
      { x: cx - (cx - viewMinRef.current.x) * zoom, y: cy - (cy - viewMinRef.current.y) * zoom },
      { x: cx + (viewMaxRef.current.x - cx) * zoom, y: cy + (viewMaxRef.current.y - cy) * zoom }
    );
  };

  const handleHome = () => {
    const w = canvasRef.current?.clientWidth || 1;
    const h = canvasRef.current?.clientHeight || 1;
    const aspect = h / w;
    animateTo({ x: -10, y: -10 * aspect }, { x: 10, y: 10 * aspect });
  };

  // Generate HTML axis labels directly during render to prevent stale refs
  const renderLabels = () => {
    const arr = [];
    const { x: xMin, y: yMin } = viewMinRef.current;
    const { x: xMax, y: yMax } = viewMaxRef.current;
    const rangeX = xMax - xMin;

    // 2x denser label density (unit step=1 at default [-10, 10] scope)
    const magnitude = Math.pow(10, Math.floor(Math.log10(rangeX / 10)));
    let step = magnitude;
    if (rangeX / step > 40) step *= 5;
    else if (rangeX / step > 20) step *= 2;

    const startX = Math.ceil(xMin / step) * step;
    const endX = Math.floor(xMax / step) * step;

    if (yMin <= 0 && yMax >= 0) {
      const yPos = (yMax) / (yMax - yMin) * 100;
      for (let x = startX; x <= endX; x += step) {
        if (Math.abs(x) < 1e-9 || x > xMax || x < xMin) continue;
        const xPos = (x - xMin) / (xMax - xMin) * 100;
        const formattedX = Number(x.toFixed(4)).toString();
        arr.push(
          <div key={`x-${x}`} className="absolute -translate-x-1/2 mt-1 pointer-events-none select-none" style={{ left: `${xPos}%`, top: `${yPos}%`, textShadow: '0 0 3px white, 0 0 4px white', color: '#1a1a1a', fontSize: '12px', fontWeight: 600 }}>
            {formattedX}
          </div>
        );
      }
    }

    const startY = Math.ceil(yMin / step) * step;
    const endY = Math.floor(yMax / step) * step;

    if (xMin <= 0 && xMax >= 0) {
      const xPos = (0 - xMin) / (xMax - xMin) * 100;
      for (let y = startY; y <= endY; y += step) {
        if (Math.abs(y) < 1e-9 || y > yMax || y < yMin) continue;
        const yPos = (yMax - y) / (yMax - yMin) * 100;
        const formattedY = Number(y.toFixed(4)).toString();
        arr.push(
          <div key={`y-${y}`} className="absolute -translate-y-1/2 ml-1 pointer-events-none select-none" style={{ left: `${xPos}%`, top: `${yPos}%`, textShadow: '0 0 3px white, 0 0 4px white', color: '#1a1a1a', fontSize: '12px', fontWeight: 600 }}>
            {formattedY}
          </div>
        );
      }

      const originYPos = (yMax) / (yMax - yMin) * 100;
      arr.push(
        <div key="origin" className="absolute ml-1 mt-1 pointer-events-none select-none" style={{ left: `${xPos}%`, top: `${originYPos}%`, textShadow: '0 0 3px white, 0 0 4px white', color: '#1a1a1a', fontSize: '12px', fontWeight: 600 }}>
          0
        </div>
      );
    }
    return arr;
  };

  // Force renderLabels evaluation on render counter change
  const labels = renderLabels();
  void renderCount;

  return (
    <div className={`relative overflow-hidden ${className || ''}`}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full cursor-crosshair pointer-events-none" />
      <canvas
        ref={overlayRef}
        className="absolute inset-0 w-full h-full cursor-crosshair"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        style={{ touchAction: 'none' }}
      />
      <div className="absolute inset-0 pointer-events-none">{labels}</div>
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 z-10 pointer-events-auto">
        <button onClick={handleZoomIn} className="bg-surface/80 backdrop-blur border border-border p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-surface transition-colors shadow-sm" title="Zoom In"><ZoomIn size={20} /></button>
        <button onClick={handleHome} className="bg-surface/80 backdrop-blur border border-border p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-surface transition-colors shadow-sm" title="Home Scope"><Home size={20} /></button>
        <button onClick={handleZoomOut} className="bg-surface/80 backdrop-blur border border-border p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-surface transition-colors shadow-sm" title="Zoom Out"><ZoomOut size={20} /></button>
      </div>
    </div>
  );
}
