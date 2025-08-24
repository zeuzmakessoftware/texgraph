"use client";

import { useEffect, useMemo, useRef } from "react";

export type Viewport = {
  cx: number;
  cy: number;
  ppu: number;
  width: number;
  height: number;
};

export type PlotFn = (x: number) => number | null | undefined;

export type Sample = { x: number; y: number };

export type CurveSamples = {
  points: Sample[];
};

export function worldToScreen(vp: Viewport, x: number, y: number) {
  const sx = vp.width / 2 + (x - vp.cx) * vp.ppu;
  const sy = vp.height / 2 - (y - vp.cy) * vp.ppu;
  return { sx, sy };
}

export function screenToWorld(vp: Viewport, sx: number, sy: number) {
  const x = (sx - vp.width / 2) / vp.ppu + vp.cx;
  const y = (vp.height / 2 - sy) / vp.ppu + vp.cy;
  return { x, y };
}

function pathFromSamples(vp: Viewport, pts: Sample[]) {
  const d: string[] = [];
  let started = false;
  for (const p of pts) {
    if (!Number.isFinite(p.y)) {
      started = false;
      continue;
    }
    const { sx, sy } = worldToScreen(vp, p.x, p.y);
    if (!started) {
      d.push(`M ${sx.toFixed(2)} ${sy.toFixed(2)}`);
      started = true;
    } else {
      d.push(`L ${sx.toFixed(2)} ${sy.toFixed(2)}`);
    }
  }
  return d.join(" ");
}

export default function GraphCanvas({
  viewport,
  onViewportChange,
  plots,
  onSamples,
  styles,
  curveLimits,
  pointSets,
  pointStyles,
  pointLimits,
  wireSurfaces,
  wireStyles,
  vectorSets,
  vectorStyles,
  vectorLimits,
  interactionMode = "pan",
  onRotate,
  showAxes = true,
}: {
  viewport: Viewport;
  onViewportChange: (vp: Viewport) => void;
  plots: PlotFn[];
  onSamples?: (curves: CurveSamples[]) => void;
  styles?: { color: string; width: number; visible: boolean }[];
  curveLimits?: { xMin?: number; xMax?: number; yMin?: number; yMax?: number }[];
  pointSets?: { x: number; y: number }[][];
  pointStyles?: { color?: string; pointRadius?: number; visible?: boolean }[];
  pointLimits?: { xMin?: number; xMax?: number; yMin?: number; yMax?: number }[];
  wireSurfaces?: { x: number; y: number }[][][];
  wireStyles?: { color?: string; width?: number; visible?: boolean }[];
  vectorSets?: { from: { x: number; y: number }; to: { x: number; y: number } }[][];
  vectorStyles?: { color?: string; width?: number; visible?: boolean }[];
  vectorLimits?: { xMin?: number; xMax?: number; yMin?: number; yMax?: number }[];
  interactionMode?: "pan" | "rotate";
  onRotate?: (dYawDeg: number, dPitchDeg: number) => void;
  showAxes?: boolean;
}) {
  const ref = useRef<SVGSVGElement | null>(null);
  const stateRef = useRef({ dragging: false, startX: 0, startY: 0, lastX: 0, lastY: 0, startCx: 0, startCy: 0 });

  const curves = useMemo(() => {
    const { width, ppu, cx } = viewport;
    const xMin = cx - width / (2 * ppu);
    const xMax = cx + width / (2 * ppu);
    const N = Math.max(200, Math.min(1200, Math.floor(width)));
    const step = (xMax - xMin) / N;
    const result: CurveSamples[] = plots.map(() => ({ points: [] }));
    for (let i = 0; i <= N; i++) {
      const x = xMin + i * step;
      plots.forEach((fn, idx) => {
        let y: number | null | undefined = null;
        try {
          y = fn(x);
        } catch {
          y = null;
        }
        const lim = curveLimits?.[idx];
        const outOfX = (lim?.xMin != null && x < lim.xMin) || (lim?.xMax != null && x > lim.xMax);
        if (outOfX) {
          result[idx].points.push({ x, y: Number.NaN });
          return;
        }
        if (y == null || !Number.isFinite(y)) {
          result[idx].points.push({ x, y: Number.NaN });
          return;
        }
        const outOfY = (lim?.yMin != null && y < lim.yMin) || (lim?.yMax != null && y > lim.yMax);
        result[idx].points.push({ x, y: outOfY ? Number.NaN : y });
      });
    }
    return result;
  }, [viewport, plots, curveLimits]);

  useEffect(() => {
    onSamples?.(curves);
  }, [curves, onSamples]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const onDown = (e: PointerEvent) => {
      (e.target as Element).setPointerCapture?.(e.pointerId);
      stateRef.current = {
        dragging: true,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        startCx: viewport.cx,
        startCy: viewport.cy,
      };
    };
    const onMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      if (interactionMode === "rotate") {
        const ddx = e.clientX - stateRef.current.lastX;
        const ddy = e.clientY - stateRef.current.lastY;
        stateRef.current.lastX = e.clientX;
        stateRef.current.lastY = e.clientY;
        const yawPerPx = 0.4;
        const pitchPerPx = 0.4;
        onRotate?.(ddx * yawPerPx, -ddy * pitchPerPx);
        return;
      }
      const dx = e.clientX - stateRef.current.startX;
      const dy = e.clientY - stateRef.current.startY;
      onViewportChange({ ...viewport, cx: stateRef.current.startCx - dx / viewport.ppu, cy: stateRef.current.startCy + dy / viewport.ppu });
    };
    const onUp = () => {
      stateRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const scaleFactor = Math.pow(1.1, -e.deltaY / 100);
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = screenToWorld(viewport, sx, sy);
      const newPpu = Math.max(10, Math.min(2000, viewport.ppu * scaleFactor));
      const vp2 = { ...viewport, ppu: newPpu };
      const after = screenToWorld(vp2, sx, sy);
      const cx = viewport.cx + (before.x - after.x);
      const cy = viewport.cy + (before.y - after.y);
      onViewportChange({ ...vp2, cx, cy });
    };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [viewport, onViewportChange, interactionMode, onRotate]);

  const paths = useMemo(() => curves.map((c) => pathFromSamples(viewport, c.points)), [curves, viewport]);

  const axes = useMemo(() => {
    const { sx: x0 } = worldToScreen(viewport, 0, 0);
    const { sy: y0 } = worldToScreen(viewport, 0, 0);
    return { x0, y0 };
  }, [viewport]);

  return (
    <svg ref={ref} className="w-full h-full touch-none cursor-grab active:cursor-grabbing">
      {showAxes && (
        <>
          <line x1={axes.x0} x2={axes.x0} y1={0} y2={viewport.height} stroke="currentColor" strokeOpacity={0.3} />
          <line y1={axes.y0} y2={axes.y0} x1={0} x2={viewport.width} stroke="currentColor" strokeOpacity={0.3} />
        </>
      )}
      {paths.map((d, i) => {
        const st = styles?.[i];
        if (st && !st.visible) return null;
        const stroke = st?.color ?? "currentColor";
        const strokeWidth = st?.width ?? 1.5;
        return <path key={i} d={d} fill="none" stroke={stroke} strokeWidth={strokeWidth} />;
      })}
      {wireSurfaces?.map((lines, i) => {
        const st = wireStyles?.[i];
        if (st && st.visible === false) return null;
        const stroke = st?.color ?? "currentColor";
        const strokeWidth = st?.width ?? 1;
        return (
          <g key={`wire-${i}`} fill="none" stroke={stroke} strokeWidth={strokeWidth}>
            {lines.map((poly, j) => {
              if (!poly || poly.length === 0) return null;
              const d = pathFromSamples(viewport, poly.map((p) => ({ x: p.x, y: p.y })));
              return <path key={j} d={d} />;
            })}
          </g>
        );
      })}
      {vectorSets?.map((set, i) => {
        const vst = vectorStyles?.[i];
        if (vst && vst.visible === false) return null;
        const stroke = vst?.color ?? "currentColor";
        const strokeWidth = vst?.width ?? 1.5;
        const lim = vectorLimits?.[i];
        const arrowSize = 9;
        const arrowWidth = 6;
        return (
          <g key={`vec-${i}`} stroke={stroke} fill={stroke} strokeWidth={strokeWidth}>
            {set.map((v, j) => {
              const a = v.from, b = v.to;
              if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return null;
              if (lim) {
                const outA = (lim.xMin != null && a.x < lim.xMin) || (lim.xMax != null && a.x > lim.xMax) || (lim.yMin != null && a.y < lim.yMin) || (lim.yMax != null && a.y > lim.yMax);
                const outB = (lim.xMin != null && b.x < lim.xMin) || (lim.xMax != null && b.x > lim.xMax) || (lim.yMin != null && b.y < lim.yMin) || (lim.yMax != null && b.y > lim.yMax);
                if (outA || outB) return null;
              }
              const { sx: x1, sy: y1 } = worldToScreen(viewport, a.x, a.y);
              const { sx: x2, sy: y2 } = worldToScreen(viewport, b.x, b.y);
              const dx = x2 - x1, dy = y2 - y1;
              const len = Math.hypot(dx, dy);
              if (len < 1e-3) return null;
              const ux = dx / len, uy = dy / len;
              const bx = x2 - ux * arrowSize;
              const by = y2 - uy * arrowSize;
              const px = -uy, py = ux;
              const lpx = bx + px * (arrowWidth / 2);
              const lpy = by + py * (arrowWidth / 2);
              const rpx = bx - px * (arrowWidth / 2);
              const rpy = by - py * (arrowWidth / 2);
              const poly = `${x2},${y2} ${lpx},${lpy} ${rpx},${rpy}`;
              return (
                <g key={j}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} />
                  <polygon points={poly} />
                </g>
              );
            })}
          </g>
        );
      })}
      {pointSets?.map((set, i) => {
        const pst = pointStyles?.[i];
        if (pst && pst.visible === false) return null;
        const fill = pst?.color ?? "currentColor";
        const rpx = (pst?.pointRadius ?? 2) * 1;
        const lim = pointLimits?.[i];
        return (
          <g key={`pts-${i}`} fill={fill} stroke="none">
            {set.map((p, j) => {
              if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
              if (lim) {
                if ((lim.xMin != null && p.x < lim.xMin) || (lim.xMax != null && p.x > lim.xMax)) return null;
                if ((lim.yMin != null && p.y < lim.yMin) || (lim.yMax != null && p.y > lim.yMax)) return null;
              }
              const { sx, sy } = worldToScreen(viewport, p.x, p.y);
              return <circle key={j} cx={sx} cy={sy} r={rpx} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
