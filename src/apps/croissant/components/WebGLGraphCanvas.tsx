import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { ZoomIn, ZoomOut, Home, Compass, Flame, Sliders, Settings, Maximize2 } from 'lucide-react';
import type { ExpressionItem } from '../hooks/useExpressions';
import type { VisualSettings } from '../hooks/useVisualSettings';
import { generateFragmentShader } from '../engine/glsl-compiler';
import { buildGraphScene, createSceneCaches, type SceneCaches } from '../engine/graphScene';
import { plotExplicitY, plotExplicitX, drawTransformedGrid } from '../engine/plotters';
import { createCurveFades, createFadeScheduler, stepCurveFades } from '../engine/curveFades';
import type { SceneExplicit } from '../engine/graphScene';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';

import { formatNumber } from '../engine/numberFormatter';
import { computeBackingSize, DEFAULT_MAX_CANVAS_DIM } from '../engine/canvasSizing';
import type { EngineMessage } from '../engine/engineMessage';

const VS_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

function rgbToCss(c: [number, number, number]): string {
  return `rgb(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)})`;
}

function calculateEasing(t: number, mode: 'cubic' | 'linear' | 'smoothstep' = 'cubic'): number {
  if (mode === 'linear') return t;
  if (mode === 'smoothstep') return t * t * (3 - 2 * t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface WebGLGraphCanvasProps {
  expressions: ExpressionItem[];
  className?: string;
  animatingMatrixId?: string | null;
  settings?: VisualSettings;
  updateSetting?: <K extends keyof VisualSettings>(key: K, value: VisualSettings[K]) => void;
  onOpenSettings?: (tab?: 'appearance' | 'animation' | 'grid' | 'vectors' | 'performance') => void;
  /** Called with cell id -> message for implicit curves that cannot be drawn. */
  onRenderErrors?: (errors: Record<string, EngineMessage>) => void;
}

export default function WebGLGraphCanvas({
  expressions,
  className,
  animatingMatrixId = null,
  settings,
  updateSetting,
  onOpenSettings,
  onRenderErrors,
}: WebGLGraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<WebGLRenderingContext | null>(null);
  const programRef = useRef<WebGLProgram | null>(null);
  const maxCanvasDimRef = useRef<number>(DEFAULT_MAX_CANVAS_DIM);

  const viewMinRef = useRef({ x: -10, y: -10 });
  const viewMaxRef = useRef({ x: 10, y: 10 });
  const [renderCount, forceRender] = useState(0);

  const isDragging = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });
  const animRef = useRef<number | null>(null);

  const animProgressRef = useRef<number>(0);
  const animFrameIdRef = useRef<number | null>(null);

  const updateView = () => forceRender((n) => n + 1);

  // Fix aspect ratio based on canvas dimensions & settings
  const fixAspectRatio = useCallback(() => {
    if (settings?.aspectRatioMode === 'free') return;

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
  }, [settings?.aspectRatioMode]);

  const interruptAnimation = () => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  };

  const animateTo = (targetMin: { x: number; y: number }, targetMax: { x: number; y: number }) => {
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
        y: startMin.y + (targetMin.y - startMin.y) * t,
      };
      viewMaxRef.current = {
        x: startMax.x + (targetMax.x - startMax.x) * t,
        y: startMax.y + (targetMax.y - startMax.y) * t,
      };

      updateView();

      if (p < 1) animRef.current = requestAnimationFrame(tick);
      else animRef.current = null;
    };
    animRef.current = requestAnimationFrame(tick);
  };

  // Build the scene (GLSL for implicit curves, CPU lists for the overlay).
  // Parse results come from the cells and compiled mathjs functions are
  // cached, so editing a note does not re-parse or recompile math cells.
  const sceneCachesRef = useRef<SceneCaches>(createSceneCaches());
  const scene = useMemo(
    () => buildGraphScene(expressions, settings?.theme, sceneCachesRef.current),
    [expressions, settings?.theme]
  );
  const { glslCompiled, cpuVectors, cpuMatrices, cpuExplicit } = scene;

  // The shader is relinked only when its source text changes: text/plain
  // edits and explicit-curve visibility toggles produce the same string.
  const fsSource = useMemo(() => generateFragmentShader(glslCompiled), [glslCompiled]);
  const glslCompiledRef = useRef(glslCompiled);
  glslCompiledRef.current = glslCompiled;

  // Cells whose GLSL compiled but failed in the driver (compile or link).
  const [shaderFailures, setShaderFailures] = useState<Record<string, EngineMessage>>({});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl = glRef.current;
    if (!gl) {
      gl = canvas.getContext('webgl', { antialias: settings?.antiAliasing ?? true });
      if (!gl) {
        // No WebGL: the overlay still draws; implicit curves cannot.
        const failures: Record<string, EngineMessage> = {};
        for (const expr of glslCompiledRef.current) failures[expr.id] = { code: 'no-webgl' };
        setShaderFailures((prev) => (JSON.stringify(prev) === JSON.stringify(failures) ? prev : failures));
        updateView();
        return;
      }
      glRef.current = gl;
      const maxRenderbuffer = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number;
      const maxViewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | null;
      maxCanvasDimRef.current = Math.min(
        DEFAULT_MAX_CANVAS_DIM,
        maxRenderbuffer || DEFAULT_MAX_CANVAS_DIM,
        maxViewport ? Math.min(maxViewport[0], maxViewport[1]) : DEFAULT_MAX_CANVAS_DIM
      );

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
    }
    const glCtx = gl;

    const buildProgram = (source: string): { program: WebGLProgram | null; log: string } => {
      const compileShader = (type: number, src: string) => {
        const shader = glCtx.createShader(type);
        if (!shader) return { shader: null, log: 'Could not create shader' };
        glCtx.shaderSource(shader, src);
        glCtx.compileShader(shader);
        if (!glCtx.getShaderParameter(shader, glCtx.COMPILE_STATUS)) {
          const log = glCtx.getShaderInfoLog(shader) || 'Shader compile failed';
          glCtx.deleteShader(shader);
          return { shader: null, log };
        }
        return { shader, log: '' };
      };
      const vs = compileShader(glCtx.VERTEX_SHADER, VS_SOURCE);
      const fs = compileShader(glCtx.FRAGMENT_SHADER, source);
      if (!vs.shader || !fs.shader) {
        if (vs.shader) glCtx.deleteShader(vs.shader);
        if (fs.shader) glCtx.deleteShader(fs.shader);
        return { program: null, log: vs.log || fs.log };
      }
      const prog = glCtx.createProgram();
      if (!prog) {
        glCtx.deleteShader(vs.shader);
        glCtx.deleteShader(fs.shader);
        return { program: null, log: 'Could not create program' };
      }
      glCtx.attachShader(prog, vs.shader);
      glCtx.attachShader(prog, fs.shader);
      glCtx.linkProgram(prog);
      glCtx.deleteShader(vs.shader);
      glCtx.deleteShader(fs.shader);
      if (!glCtx.getProgramParameter(prog, glCtx.LINK_STATUS)) {
        const log = glCtx.getProgramInfoLog(prog) || 'Shader link failed';
        glCtx.deleteProgram(prog);
        return { program: null, log };
      }
      return { program: prog, log: '' };
    };

    let { program } = buildProgram(fsSource);
    const failures: Record<string, EngineMessage> = {};

    if (!program) {
      // Find the offending curves one by one, then build without them so the
      // grid, axes and every other curve still draw.
      const exprs = glslCompiledRef.current;
      const healthy = exprs.filter((expr) => {
        const probe = buildProgram(generateFragmentShader([expr]));
        if (probe.program) {
          glCtx.deleteProgram(probe.program);
          return true;
        }
        failures[expr.id] = { code: 'gpu', detail: probe.log.split('\n')[0].trim() };
        return false;
      });
      program = buildProgram(generateFragmentShader(healthy)).program;
    }

    setShaderFailures((prev) => (JSON.stringify(prev) === JSON.stringify(failures) ? prev : failures));

    if (programRef.current) glCtx.deleteProgram(programRef.current);
    programRef.current = program;

    if (program) {
      const posLoc = glCtx.getAttribLocation(program, 'a_position');
      glCtx.enableVertexAttribArray(posLoc);
      glCtx.vertexAttribPointer(posLoc, 2, glCtx.FLOAT, false, 0, 0);
    }

    updateView();
  }, [fsSource, settings?.antiAliasing]);

  // Report per-cell render errors (GLSL generation and driver failures).
  useEffect(() => {
    if (!onRenderErrors) return;
    onRenderErrors({ ...scene.glslErrors, ...shaderFailures });
  }, [scene.glslErrors, shaderFailures, onRenderErrors]);

  // Explicit curves fade in and out as they appear and disappear (curveFades.ts).
  const curveFadesRef = useRef(createCurveFades<SceneExplicit>());
  const renderCanvasRef = useRef<() => void>(() => {});
  const [fadeScheduler] = useState(() => createFadeScheduler(() => renderCanvasRef.current()));
  useEffect(() => () => fadeScheduler.cancel(), [fadeScheduler]);

  // Main Render Loop (WebGL + Canvas2D Overlay)
  const renderCanvas = useCallback(() => {
    const gl = glRef.current;
    const prog = programRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;

    // The Canvas2D overlay (explicit curves, vectors, matrices) must render
    // even when WebGL is unavailable or the shader failed to build.
    if (!canvas || !overlay) return;

    const baseDpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const { width: backingW, height: backingH, pixelRatio: dpr } = computeBackingSize(
      w,
      h,
      baseDpr * (settings?.resolutionScale ?? 1.0),
      maxCanvasDimRef.current
    );

    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }
    if (overlay.width !== backingW || overlay.height !== backingH) {
      overlay.width = backingW;
      overlay.height = backingH;
    }

    const { x: xMin, y: yMin } = viewMinRef.current;
    const { x: xMax, y: yMax } = viewMaxRef.current;

    // Compute dynamic grid step size with user density multiplier
    const rangeX = xMax - xMin;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rangeX / 10)));
    let baseGridStep = magnitude;
    if (rangeX / baseGridStep > 40) baseGridStep *= 5;
    else if (rangeX / baseGridStep > 20) baseGridStep *= 2;

    const density = settings?.gridDensity ?? 'normal';
    const densityMult = density === 'dense' ? 0.5 : density === 'subdued' ? 2.0 : 1.0;
    const gridStep = baseGridStep * densityMult;

    // Determine color theme RGB values for WebGL Shader
    // Values match the theme tokens in src/index.css (docs/brand.md).
    const theme = settings?.theme ?? 'light';
    const highContrast = settings?.highContrast ?? false;

    // Shop window: vanilla paper, warm grid, chocolate axes.
    let bgRGB: [number, number, number] = [0.984, 0.961, 0.918];
    let gridRGB: [number, number, number] = [0.85, 0.78, 0.68];
    let axisRGB: [number, number, number] = [0.36, 0.27, 0.21];

    if (theme === 'dark') {
      // Night bakery: chocolate background, cream axes.
      bgRGB = [0.118, 0.09, 0.078];
      gridRGB = [0.32, 0.26, 0.22];
      axisRGB = [0.71, 0.62, 0.53];
    } else if (theme === 'oled') {
      bgRGB = [0.0, 0.0, 0.0];
      gridRGB = [0.26, 0.21, 0.18];
      axisRGB = [0.75, 0.68, 0.6];
    }

    if (highContrast) {
      gridRGB = theme === 'light' ? [0.62, 0.52, 0.42] : [0.55, 0.47, 0.4];
      axisRGB = theme === 'light' ? [0.12, 0.08, 0.05] : [1.0, 0.96, 0.9];
    }

    const gridOpacity = (settings?.gridOpacity ?? 0.85) * (highContrast ? 1.2 : 1.0);
    const gridMode = settings?.gridMode ?? 'both';
    const showMajor = gridMode === 'both' || gridMode === 'major' ? 1.0 : 0.0;
    const showMinor = gridMode === 'both' || gridMode === 'minor' ? 1.0 : 0.0;

    // --- WebGL Render (Curves, Dynamic Grid, Axes) ---
    if (gl && prog) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(bgRGB[0], bgRGB[1], bgRGB[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);

      const uRes = gl.getUniformLocation(prog, 'u_resolution');
      const uMin = gl.getUniformLocation(prog, 'u_viewMin');
      const uMax = gl.getUniformLocation(prog, 'u_viewMax');
      const uGridStep = gl.getUniformLocation(prog, 'u_gridStep');
      const uDpr = gl.getUniformLocation(prog, 'u_dpr');
      const uBgColor = gl.getUniformLocation(prog, 'u_bgColor');
      const uGridColor = gl.getUniformLocation(prog, 'u_gridColor');
      const uAxisColor = gl.getUniformLocation(prog, 'u_axisColor');
      const uGridOpacity = gl.getUniformLocation(prog, 'u_gridOpacity');
      const uShowMajor = gl.getUniformLocation(prog, 'u_showMajor');
      const uShowMinor = gl.getUniformLocation(prog, 'u_showMinor');

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uMin, xMin, yMin);
      gl.uniform2f(uMax, xMax, yMax);
      if (uGridStep) gl.uniform1f(uGridStep, gridStep);
      if (uDpr) gl.uniform1f(uDpr, dpr);
      if (uBgColor) gl.uniform3f(uBgColor, bgRGB[0], bgRGB[1], bgRGB[2]);
      if (uGridColor) gl.uniform3f(uGridColor, gridRGB[0], gridRGB[1], gridRGB[2]);
      if (uAxisColor) gl.uniform3f(uAxisColor, axisRGB[0], axisRGB[1], axisRGB[2]);
      if (uGridOpacity) gl.uniform1f(uGridOpacity, gridOpacity);
      if (uShowMajor) gl.uniform1f(uShowMajor, showMajor);
      if (uShowMinor) gl.uniform1f(uShowMinor, showMinor);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // --- Canvas2D Render (Matrix transformations, Vector Fields and Explicit Functions) ---
    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (!gl || !prog) {
      // No WebGL pass: paint the background and axes so the 2D curves stay readable.
      ctx.fillStyle = rgbToCss(bgRGB);
      ctx.fillRect(0, 0, overlay.width, overlay.height);
      ctx.strokeStyle = rgbToCss(axisRGB);
      ctx.lineWidth = 1.5 * dpr;
      const ax = (-xMin / (xMax - xMin)) * overlay.width;
      const ay = (yMax / (yMax - yMin)) * overlay.height;
      ctx.beginPath();
      ctx.moveTo(ax, 0);
      ctx.lineTo(ax, overlay.height);
      ctx.moveTo(0, ay);
      ctx.lineTo(overlay.width, ay);
      ctx.stroke();
    }

    const scaleX = overlay.width / (xMax - xMin);
    const scaleY = overlay.height / (yMax - yMin);
    const originX = -xMin * scaleX;
    const originY = yMax * scaleY;

    const mathToPxX = (mx: number) => originX + mx * scaleX;
    const mathToPxY = (my: number) => originY - my * scaleY;

    // Render Matrix Transformed Grids
    if (cpuMatrices && cpuMatrices.length > 0) {
      const gridOpts = {
        gridOpacity: settings?.matrixGridOpacity ?? 0.5,
        subdivisions: settings?.matrixGridSubdivisions ?? 'normal',
        showBasisVectors: settings?.matrixShowBasisVectors ?? false,
      };

      for (const mItem of cpuMatrices) {
        let displayMatrix = mItem.matrix;
        if (mItem.id === animatingMatrixId) {
          const t = calculateEasing(animProgressRef.current, settings?.matrixEasing);
          displayMatrix = [
            [1 + (mItem.matrix[0][0] - 1) * t, (mItem.matrix[0][1] - 0) * t],
            [(mItem.matrix[1][0] - 0) * t, 1 + (mItem.matrix[1][1] - 1) * t],
          ];
        }
        drawTransformedGrid(ctx, displayMatrix, scaleX, scaleY, originX, originY, xMin, xMax, yMin, yMax, mItem.color, gridStep, gridOpts);
      }
    }

    // Render Explicit Functions, each at its fade opacity.
    const fades = stepCurveFades(curveFadesRef.current, cpuExplicit ?? [], performance.now(), !prefersReducedMotion());
    if (fades.animating) fadeScheduler.request();
    if (fades.draw.length > 0) {
      for (const { item: expr, alpha } of fades.draw) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = expr.color;
        ctx.lineWidth = 2.5 * dpr;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();

        if (expr.type === 'explicit-y') {
          plotExplicitY(ctx, expr.evaluate, overlay.width, overlay.height, xMin, xMax, mathToPxY, expr.domainConstraints, {
            holeFill: rgbToCss(bgRGB),
            pixelRatio: dpr,
          });
        } else if (expr.type === 'explicit-x') {
          plotExplicitX(ctx, expr.evaluate, overlay.width, overlay.height, yMin, yMax, scaleX, originX);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Render Vectors / Vector Fields with Dynamic Zoom Step & User Settings
    if (cpuVectors && cpuVectors.length > 0) {
      const vectorStepMult = settings?.vectorGridStep ?? 1.0;
      const vStep = Math.max(0.0001, baseGridStep * vectorStepMult);
      const vLenScale = settings?.vectorLengthScale ?? 0.2;
      const vNormalize = settings?.vectorNormalize ?? false;
      const vLenMode = settings?.vectorLengthMode ?? 'grid-relative';
      const colorMode = settings?.vectorColorMode ?? 'monochrome';
      const constVecMode = settings?.constantVectorMode ?? 'origin';
      const showVecLabels = settings?.showVectorLabels ?? true;

      const pad = 1;
      const startX = (Math.ceil(xMin / vStep) - pad) * vStep;
      const endX = (Math.floor(xMax / vStep) + pad) * vStep;
      const startY = (Math.ceil(yMin / vStep) - pad) * vStep;
      const endY = (Math.floor(yMax / vStep) + pad) * vStep;

      for (const vec of cpuVectors) {
        const effectiveRenderMode = vec.vectorRenderMode || (vec.isConstantVector ? (constVecMode === 'field' ? 'field' : 'single') : 'field');
        const effectiveLenScale = vec.vectorLengthScale ?? vLenScale;

        // If vector is constant and effective render mode is 'single', render as a singular position vector from (0,0)
        if (vec.isConstantVector && vec.constantVectorValue && effectiveRenderMode === 'single') {
          const [vx, vy] = vec.constantVectorValue;

          // Origin (0,0) position in screen coordinates
          const px1 = mathToPxX(0);
          const py1 = mathToPxY(0);

          // Vector tip position in screen coordinates
          const px2 = mathToPxX(vx);
          const py2 = mathToPxY(vy);

          const arrowColor = vec.color;
          const headLen = 12 * dpr;

          ctx.strokeStyle = arrowColor;
          ctx.fillStyle = arrowColor;
          ctx.lineWidth = 3.2 * dpr;

          // Shaft line
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.stroke();

          // Arrow head
          const angle = Math.atan2(py2 - py1, px2 - px1);
          ctx.beginPath();
          ctx.moveTo(px2, py2);
          ctx.lineTo(px2 - headLen * Math.cos(angle - Math.PI / 6), py2 - headLen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(px2 - headLen * Math.cos(angle + Math.PI / 6), py2 - headLen * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fill();

          // Origin marker dot
          ctx.beginPath();
          ctx.arc(px1, py1, 3.5 * dpr, 0, Math.PI * 2);
          ctx.fill();

          // End-cap coordinate label near tip
          if (showVecLabels) {
            const formattedVx = formatNumber(vx, {
              enableScientificNotation: settings?.enableScientificNotation ?? true,
              scientificNotationThreshold: settings?.scientificNotationThreshold ?? 1000,
            });
            const formattedVy = formatNumber(vy, {
              enableScientificNotation: settings?.enableScientificNotation ?? true,
              scientificNotationThreshold: settings?.scientificNotationThreshold ?? 1000,
            });
            const labelText = `[${formattedVx}, ${formattedVy}]`;

            ctx.font = `bold ${Math.round(15 * dpr)}px sans-serif`;
            ctx.fillStyle = arrowColor;

            const labelOffsetDist = headLen + 10 * dpr;
            const lx = px2 + Math.cos(angle) * labelOffsetDist;
            const ly = py2 + Math.sin(angle) * labelOffsetDist;

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(labelText, lx, ly);
          }

          continue;
        }

        ctx.lineWidth = 2.2 * dpr;
        const effectiveColorMode = vec.vectorColorMode || colorMode;
        const effectiveLengthMode = vec.vectorLengthMode || vLenMode;
        const effectiveNormalize = vec.vectorNormalize ?? vNormalize;

        // Scan visible grid points to collect vector magnitudes and find average (mean) magnitude across viewport
        let sumMag = 0;
        let countMag = 0;
        let maxVisibleMag = 0.0001;

        for (let x = startX; x <= endX; x += vStep) {
          for (let y = startY; y <= endY; y += vStep) {
            try {
              const res = vec.evaluate.evaluate({ x, y });
              const rawVal = res && typeof res.toArray === 'function' ? res.toArray() : res?.valueOf ? res.valueOf() : res;
              const val = rawVal && typeof rawVal.toArray === 'function' ? rawVal.toArray() : rawVal;
              if (Array.isArray(val) && val.length >= 2) {
                const vx = Array.isArray(val[0]) ? val[0][0] : val[0];
                const vy = Array.isArray(val[1]) ? val[1][0] : val[1];
                if (Number.isFinite(vx) && Number.isFinite(vy)) {
                  const m = Math.hypot(vx, vy);
                  if (Number.isFinite(m)) {
                    sumMag += m;
                    countMag++;
                    if (m > maxVisibleMag) maxVisibleMag = m;
                  }
                }
              }
            } catch {}
          }
        }

        // Determine average (mean) magnitude across visible viewport
        const avgMag = countMag > 0 ? sumMag / countMag : maxVisibleMag;

        // 100% Linear Viewport-Adaptive Scale Factor:
        // Anchors average rendered vector magnitude to exactly 1.0 * vStep (scaled by effectiveLenScale / 0.2)
        const linearScaleFactor = (1.0 * vStep * (effectiveLenScale / 0.2)) / Math.max(1e-6, avgMag);
        const maxAllowedLen = 1.2 * vStep;
        const headLen = 9 * dpr;

        for (let x = startX; x <= endX; x += vStep) {
          for (let y = startY; y <= endY; y += vStep) {
            try {
              const res = vec.evaluate.evaluate({ x, y });
              const rawVal = res && typeof res.toArray === 'function' ? res.toArray() : res?.valueOf ? res.valueOf() : res;
              const val = rawVal && typeof rawVal.toArray === 'function' ? rawVal.toArray() : rawVal;

              if (Array.isArray(val) && val.length >= 2) {
                let vx = Array.isArray(val[0]) ? val[0][0] : val[0];
                let vy = Array.isArray(val[1]) ? val[1][0] : val[1];
                if (!Number.isFinite(vx) || !Number.isFinite(vy)) continue;

                const mag = Math.hypot(vx, vy);
                if (!Number.isFinite(mag)) continue;

                if (effectiveNormalize) {
                  if (mag > 1e-6) {
                    vx = (vx / mag) * 1.0 * vStep * (effectiveLenScale / 0.2);
                    vy = (vy / mag) * 1.0 * vStep * (effectiveLenScale / 0.2);
                  }
                } else if (effectiveLengthMode === 'grid-relative') {
                  // 100% Linear magnitude scaling based on viewport average magnitude
                  vx *= linearScaleFactor;
                  vy *= linearScaleFactor;

                  // Soft-cap extreme corner outliers to max 1.2 grid steps
                  const arrowLen = Math.hypot(vx, vy);
                  if (arrowLen > maxAllowedLen) {
                    vx = (vx / arrowLen) * maxAllowedLen;
                    vy = (vy / arrowLen) * maxAllowedLen;
                  }
                } else {
                  vx *= effectiveLenScale;
                  vy *= effectiveLenScale;
                }

                const px1 = mathToPxX(x);
                const py1 = mathToPxY(y);
                const px2 = mathToPxX(x + vx);
                const py2 = mathToPxY(y + vy);

                const minPxX = Math.min(px1, px2) - headLen;
                const maxPxX = Math.max(px1, px2) + headLen;
                const minPxY = Math.min(py1, py2) - headLen;
                const maxPxY = Math.max(py1, py2) + headLen;

                // Screen bounding-box intersection check
                if (maxPxX < 0 || minPxX > overlay.width || maxPxY < 0 || minPxY > overlay.height) {
                  continue;
                }

                let arrowColor = vec.color;
                if (effectiveColorMode === 'magnitude') {
                  const normRatio = maxVisibleMag > 0 ? Math.min(1.0, Math.max(0.0, mag / maxVisibleMag)) : 0;
                  const hue = (1.0 - normRatio) * 240; // 240=Blue (slow/min), 120=Green, 0=Red (fast/max)
                  arrowColor = `hsl(${hue.toFixed(1)}, 90%, 55%)`;
                }

                ctx.strokeStyle = arrowColor;
                ctx.fillStyle = arrowColor;

                ctx.beginPath();
                ctx.moveTo(px1, py1);
                ctx.lineTo(px2, py2);
                ctx.stroke();

                const angle = Math.atan2(py2 - py1, px2 - px1);
                ctx.beginPath();
                ctx.moveTo(px2, py2);
                ctx.lineTo(px2 - headLen * Math.cos(angle - Math.PI / 5), py2 - headLen * Math.sin(angle - Math.PI / 5));
                ctx.lineTo(px2 - headLen * Math.cos(angle + Math.PI / 5), py2 - headLen * Math.sin(angle + Math.PI / 5));
                ctx.closePath();
                ctx.fill();
              }
            } catch {
              /* ignore math err */
            }
          }
        }
      }
    }
  }, [cpuVectors, cpuMatrices, cpuExplicit, animatingMatrixId, settings, fadeScheduler]);

  // Internal matrix animation loop
  useEffect(() => {
    if (!animatingMatrixId) {
      animProgressRef.current = 0;
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
      renderCanvas();
      return;
    }

    const duration = settings?.matrixAnimationDuration ?? 1500;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      animProgressRef.current = progress;
      renderCanvas();

      if (progress < 1) {
        animFrameIdRef.current = requestAnimationFrame(tick);
      } else {
        animFrameIdRef.current = null;
      }
    };

    animFrameIdRef.current = requestAnimationFrame(tick);
    return () => {
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
    };
  }, [animatingMatrixId, settings?.matrixAnimationDuration, renderCanvas]);

  // Hook into render loop when bounds or animations change
  useEffect(() => {
    renderCanvasRef.current = renderCanvas;
    renderCanvas();
  });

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
  }, [renderCanvas, fixAspectRatio]);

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

  // Native Non-Passive Wheel & Trackpad Pinch Zoom Listener
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      interruptAnimation();

      const rect = overlay.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const w = overlay.clientWidth;
      const h = overlay.clientHeight;
      if (w === 0 || h === 0) return;

      const rx = mx / w;
      const ry = my / h;
      const currentSpanX = viewMaxRef.current.x - viewMinRef.current.x;
      const currentSpanY = viewMaxRef.current.y - viewMinRef.current.y;

      const mathX = viewMinRef.current.x + rx * currentSpanX;
      const mathY = viewMaxRef.current.y - ry * currentSpanY;

      // Trackpad pinch vs discrete mouse wheel scale calculation
      let zoomFactor: number;
      if (e.ctrlKey) {
        // Trackpad pinch gesture (e.ctrlKey === true)
        zoomFactor = Math.exp(e.deltaY * 0.005);
      } else {
        // Standard mouse wheel
        zoomFactor = e.deltaY > 0 ? 1.1 : 1 / 1.1;
      }

      const newSpanX = currentSpanX * zoomFactor;
      const newSpanY = currentSpanY * zoomFactor;

      viewMinRef.current = {
        x: mathX - rx * newSpanX,
        y: mathY - (1 - ry) * newSpanY,
      };
      viewMaxRef.current = {
        x: mathX + (1 - rx) * newSpanX,
        y: mathY + ry * newSpanY,
      };
      updateView();
    };

    overlay.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      overlay.removeEventListener('wheel', handleNativeWheel);
    };
  }, []);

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

  // Generate HTML axis labels directly during render
  const renderLabels = () => {
    const labelMode = settings?.labelDensity ?? 'default';
    if (labelMode === 'none') return [];

    const arr = [];
    const { x: xMin, y: yMin } = viewMinRef.current;
    const { x: xMax, y: yMax } = viewMaxRef.current;
    const rangeX = xMax - xMin;

    const magnitude = Math.pow(10, Math.floor(Math.log10(rangeX / 10)));
    let step = magnitude;
    if (rangeX / step > 40) step *= 5;
    else if (rangeX / step > 20) step *= 2;

    if (labelMode === 'sparse') {
      step *= 2;
    }

    const startX = Math.ceil(xMin / step) * step;
    const endX = Math.floor(xMax / step) * step;

    const isLight = settings?.theme === 'light';
    const labelColor = isLight ? '#3b2a20' : '#f3e6d3';
    const shadowColor = isLight ? 'rgba(251,245,234,0.9)' : 'rgba(30,23,20,0.9)';

    const formatOptions = {
      enableScientificNotation: settings?.enableScientificNotation ?? true,
      scientificNotationThreshold: settings?.scientificNotationThreshold ?? 1000,
    };

    if (yMin <= 0 && yMax >= 0) {
      const yPos = (yMax / (yMax - yMin)) * 100;
      for (let x = startX; x <= endX; x += step) {
        if (Math.abs(x) < 1e-9 || x > xMax || x < xMin) continue;
        const xPos = ((x - xMin) / (xMax - xMin)) * 100;
        const formattedX = formatNumber(x, formatOptions);
        arr.push(
          <div
            key={`x-${x}`}
            className="absolute -translate-x-1/2 mt-1 pointer-events-none select-none transition-colors"
            style={{
              left: `${xPos}%`,
              top: `${yPos}%`,
              textShadow: `0 0 4px ${shadowColor}`,
              color: labelColor,
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {formattedX}
          </div>
        );
      }
    }

    if (xMin <= 0 && xMax >= 0) {
      const xPos = (-xMin / (xMax - xMin)) * 100;
      const startY = Math.ceil(yMin / step) * step;
      const endY = Math.floor(yMax / step) * step;
      for (let y = startY; y <= endY; y += step) {
        if (Math.abs(y) < 1e-9 || y > yMax || y < yMin) continue;
        const yPos = ((yMax - y) / (yMax - yMin)) * 100;
        const formattedY = formatNumber(y, formatOptions);
        arr.push(
          <div
            key={`y-${y}`}
            className="absolute -translate-y-1/2 ml-1 pointer-events-none select-none transition-colors"
            style={{
              left: `${xPos}%`,
              top: `${yPos}%`,
              textShadow: `0 0 4px ${shadowColor}`,
              color: labelColor,
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {formattedY}
          </div>
        );
      }
    }

    if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
      const xPos = (-xMin / (xMax - xMin)) * 100;
      const originYPos = (yMax / (yMax - yMin)) * 100;
      arr.push(
        <div
          key="origin-0"
          className="absolute ml-1 mt-1 pointer-events-none select-none transition-colors"
          style={{
            left: `${xPos}%`,
            top: `${originYPos}%`,
            textShadow: `0 0 4px ${shadowColor}`,
            color: labelColor,
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          0
        </div>
      );
    }
    return arr;
  };

  const labels = renderLabels();
  void renderCount;

  const hasActiveVectorField = expressions.some((e) => e.visible && e.type === 'math' && e.isVector);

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
        style={{ touchAction: 'none' }}
      />
      <div className="absolute inset-0 pointer-events-none">{labels}</div>

      {/* Floating Canvas Quick Controls Bar (Vector Field active) */}
      {hasActiveVectorField && settings && updateSetting && (
        <div className="absolute bottom-4 left-4 z-10 pointer-events-auto flex items-center gap-2 bg-surface/85 backdrop-blur-md border border-border px-3 py-1.5 rounded-xl shadow-lg text-xs animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center gap-1.5 font-semibold text-text-primary pr-2 border-r border-border/60">
            <Compass size={14} className="text-primary" />
            <span className="hidden sm:inline">Vector field</span>
          </div>

          {/* Heatmap Toggle Button */}
          <button
            onClick={() =>
              updateSetting('vectorColorMode', settings.vectorColorMode === 'magnitude' ? 'monochrome' : 'magnitude')
            }
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition-all ${
              settings.vectorColorMode === 'magnitude'
                ? 'bg-citron/20 text-text-primary border border-citron/40 shadow-xs'
                : 'bg-surface-hover hover:bg-primary/10 text-text-secondary hover:text-text-primary border border-transparent'
            }`}
            title="Toggle vector magnitude heatmap"
          >
            <Flame
              size={13}
              className={settings.vectorColorMode === 'magnitude' ? 'text-primary animate-pulse' : 'text-text-secondary'}
            />
            <span>Heatmap: {settings.vectorColorMode === 'magnitude' ? 'ON' : 'OFF'}</span>
          </button>

          {/* Normalization Toggle Button */}
          <button
            onClick={() => updateSetting('vectorNormalize', !settings.vectorNormalize)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition-all ${
              settings.vectorNormalize
                ? 'bg-primary/20 text-primary border border-primary/40 shadow-xs'
                : 'bg-surface-hover hover:bg-primary/10 text-text-secondary hover:text-text-primary border border-transparent'
            }`}
            title="Toggle vector length normalization (uniform arrow lengths)"
          >
            <Maximize2
              size={13}
              className={settings.vectorNormalize ? 'text-primary' : 'text-text-secondary'}
            />
            <span>Normalize: {settings.vectorNormalize ? 'ON' : 'OFF'}</span>
          </button>

          {/* Scale Cycle Button */}
          <button
            onClick={() => {
              const scales = [0.1, 0.2, 0.5, 1.0, 1.5];
              const curr = settings.vectorLengthScale;
              let currIdx = scales.findIndex((s) => Math.abs(s - curr) < 0.05);
              if (currIdx === -1) {
                let minDiff = Infinity;
                scales.forEach((s, idx) => {
                  const diff = Math.abs(s - curr);
                  if (diff < minDiff) {
                    minDiff = diff;
                    currIdx = idx;
                  }
                });
              }
              const nextIdx = (currIdx + 1) % scales.length;
              updateSetting('vectorLengthScale', scales[nextIdx]);
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium bg-surface-hover hover:bg-primary/10 text-text-secondary hover:text-text-primary border border-transparent transition-all"
            title="Cycle vector length scale (0.1x -> 0.2x -> 0.5x -> 1.0x -> 1.5x)"
          >
            <Sliders size={13} />
            <span>Scale: {settings.vectorLengthScale.toFixed(2)}x</span>
          </button>

          {/* Settings Drawer Deep Link */}
          {onOpenSettings && (
            <button
              onClick={() => onOpenSettings('vectors')}
              className="p-1 text-text-secondary hover:text-primary hover:bg-surface-hover rounded-lg transition-colors ml-0.5"
              title="Open all vector preferences"
            >
              <Settings size={15} />
            </button>
          )}
        </div>
      )}

      {/* Navigation Zoom Controls */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 z-10 pointer-events-auto">
        <button
          onClick={handleZoomIn}
          className="bg-surface/80 backdrop-blur border border-border p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-surface transition-colors shadow-sm"
          title="Zoom in"
        >
          <ZoomIn size={20} />
        </button>
        <button
          onClick={handleHome}
          className="bg-surface/80 backdrop-blur border border-border p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-surface transition-colors shadow-sm"
          title="Home scope"
        >
          <Home size={20} />
        </button>
        <button
          onClick={handleZoomOut}
          className="bg-surface/80 backdrop-blur border border-border p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-surface transition-colors shadow-sm"
          title="Zoom out"
        >
          <ZoomOut size={20} />
        </button>
      </div>
    </div>
  );
}
