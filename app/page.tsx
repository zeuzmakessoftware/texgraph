"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Parser } from "expr-eval";
import type { Expression } from "expr-eval";
import GraphCanvas, { type Viewport, type CurveSamples } from "./components/GraphCanvas";
import { buildTikz, buildPgfplots } from "./lib/tikz";
import { clamp, wrapDeg, makeProjector } from "./lib/math3d";
import { parsePoints2D, parsePoints3D, parseVectors2D, parseVectors3D } from "./lib/parse";
import type { ExprItem } from "./lib/types";

export default function Home() {
  const defaultColors = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#a855f7", "#06b6d4"];
  const [items, setItems] = useState<ExprItem[]>([
    { kind: "function", expr: "y = sin(x)", color: defaultColors[0], width: 1.5, visible: true, limits: {} },
  ]);
  const [tikzCode, setTikzCode] = useState<string>("\\begin{tikzpicture}\n\\end{tikzpicture}");

  const [viewport, setViewport] = useState<Viewport>({ cx: 0, cy: 0, ppu: 60, width: 800, height: 560 });
  const centerRef = useRef<HTMLDivElement | null>(null);

  const [grid, setGrid] = useState(true);
  const [gridStep, setGridStep] = useState(1);
  const [axes] = useState(true);
  const [xUnit] = useState("cm");
  const [yUnit] = useState("cm");

  const [exportFormat, setExportFormat] = useState<"tikz" | "pgfplots">("pgfplots");
  const [legend, setLegend] = useState(true);
  const [samples, setSamples] = useState(200);

  const [projYaw, setProjYaw] = useState(45);
  const [projPitch, setProjPitch] = useState(30);
  const [projZScale, setProjZScale] = useState(1);
  const [interactionMode, setInteractionMode] = useState<"pan" | "rotate">("pan");

  useEffect(() => {
    const el = centerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0].contentRect;
      setViewport((v) => ({ ...v, width: Math.max(200, cr.width), height: Math.max(200, cr.height) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fnItems = useMemo(() => items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.kind === "function"), [items]);
  const plotFns = useMemo(() => {
    const parser = new Parser();
    return fnItems
      .map(({ it }) => it.expr.trim())
      .filter((s) => s.length > 0)
      .map((s) => (s.startsWith("y=") || s.startsWith("y =")) ? s.replace(/^y\s*=\s*/i, "") : s)
      .map((expr) => {
        try {
          const ast = parser.parse(expr);
          return (x: number) => {
            const val = ast.evaluate({ x });
            return typeof val === "number" && Number.isFinite(val) ? val : Number.NaN;
          };
        } catch {
          return () => Number.NaN;
        }
      });
  }, [fnItems]);

  const lastCurvesRef = useRef<CurveSamples[] | null>(null);

  const curveStyles = useMemo(
    () => fnItems.map(({ it }) => ({ color: it.color, width: it.width, visible: it.visible })),
    [fnItems]
  );

  const curveLimits = useMemo(
    () => fnItems.map(({ it }) => it.limits ?? {}),
    [fnItems]
  );

  const projector = useMemo(() => makeProjector(projYaw, projPitch, projZScale), [projYaw, projPitch, projZScale]);

  const pointItems = useMemo(() => items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.kind === "points2d" || it.kind === "points3d"), [items]);
  const pointSets = useMemo(() =>
    pointItems.map(({ it }) => (it.kind === "points2d" ? parsePoints2D(it.pointsText) : parsePoints3D(it.pointsText, projector))),
  [pointItems, projector]);
  const pointStyles = useMemo(() =>
    pointItems.map(({ it }) => ({ color: it.color, pointRadius: it.pointRadius ?? 2, visible: it.visible })),
  [pointItems]);
  const pointLimits = useMemo(() => pointItems.map(({ it }) => it.limits ?? {}), [pointItems]);

  const use3DLibrary = useMemo(() => items.some((it) => it.kind === "points3d" || it.kind === "function3d" || it.kind === "vectors3d"), [items]);

  const surfaceItems = useMemo(() => items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.kind === "function3d"), [items]);
  const wireSurfaces = useMemo(() => {
    const parser = new Parser();
    const list: { x: number; y: number }[][][] = [];
    const { width, height, ppu, cx, cy } = viewport;
    const defXMin = cx - width / (2 * ppu);
    const defXMax = cx + width / (2 * ppu);
    const defYMin = cy - height / (2 * ppu);
    const defYMax = cy + height / (2 * ppu);
    for (const { it } of surfaceItems) {
      const expr = (it.expr || "").trim().replace(/^z\s*=\s*/i, "");
      let ast: Expression;
      try { ast = parser.parse(expr) as Expression; } catch { list.push([]); continue; }
      const lim = it.limits ?? {};
      const xMin = lim.xMin ?? defXMin;
      const xMax = lim.xMax ?? defXMax;
      const yMin = lim.yMin ?? defYMin;
      const yMax = lim.yMax ?? defYMax;
      const Nx = 24;
      const Ny = 24;
      const dx = (xMax - xMin) / Nx;
      const dy = (yMax - yMin) / Ny;
      const lines: { x: number; y: number }[][] = [];
      for (let ix = 0; ix <= Nx; ix++) {
        const x = xMin + ix * dx;
        const poly: { x: number; y: number }[] = [];
        for (let jy = 0; jy <= Ny; jy++) {
          const y = yMin + jy * dy;
          let z: number;
          try { z = ast.evaluate({ x, y }); } catch { continue; }
          if (!Number.isFinite(z)) { continue; }
          const p = projector(x, y, z);
          poly.push(p);
        }
        if (poly.length > 1) lines.push(poly);
      }
      for (let jy = 0; jy <= Ny; jy++) {
        const y = yMin + jy * dy;
        const poly: { x: number; y: number }[] = [];
        for (let ix = 0; ix <= Nx; ix++) {
          const x = xMin + ix * dx;
          let z: number;
          try { z = ast.evaluate({ x, y }); } catch { continue; }
          if (!Number.isFinite(z)) { continue; }
          const p = projector(x, y, z);
          poly.push(p);
        }
        if (poly.length > 1) lines.push(poly);
      }
      list.push([ ...lines ]);
    }
    return list;
  }, [surfaceItems, viewport, projector]);
  const wireStyles = useMemo(() => surfaceItems.map(({ it }) => ({ color: it.color, width: Math.max(0.5, it.width || 1), visible: it.visible })), [surfaceItems]);

  const vectorItems = useMemo(() => items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.kind === "vectors2d" || it.kind === "vectors3d"), [items]);
  const vectorSets = useMemo(() => vectorItems.map(({ it }) => (it.kind === "vectors2d" ? parseVectors2D(it.pointsText) : parseVectors3D(it.pointsText, projector))), [vectorItems, projector]);
  const vectorStyles = useMemo(() => vectorItems.map(({ it }) => ({ color: it.color, width: Math.max(0.5, it.width || 1.5), visible: it.visible })), [vectorItems]);
  const vectorLimits = useMemo(() => vectorItems.map(({ it }) => it.limits ?? {}), [vectorItems]);

  const handleSamples = (curves: CurveSamples[]) => {
    lastCurvesRef.current = curves;
    const code = exportFormat === "pgfplots"
      ? buildPgfplots(
          viewport,
          fnItems.map(({ it }) => it.expr),
          { axes, grid, samples, legend },
          curveStyles,
          curveLimits,
          pointSets,
          pointStyles,
          vectorSets,
          vectorStyles
        )
      : buildTikz(
          viewport,
          curves,
          { grid, axes, gridStep, xUnit, yUnit, use3DLibrary },
          curveStyles,
          pointSets,
          pointStyles,
          wireSurfaces,
          wireStyles,
          vectorSets,
          vectorStyles
        );
    setTikzCode(code);
  };

  useEffect(() => {
    if (!lastCurvesRef.current) return;
    const code = exportFormat === "pgfplots"
      ? buildPgfplots(
          viewport,
          fnItems.map(({ it }) => it.expr),
          { axes, grid, samples, legend },
          curveStyles,
          curveLimits,
          pointSets,
          pointStyles,
          vectorSets,
          vectorStyles
        )
      : buildTikz(
          viewport,
          lastCurvesRef.current,
          { grid, axes, gridStep, xUnit, yUnit, use3DLibrary },
          curveStyles,
          pointSets,
          pointStyles,
          wireSurfaces,
          wireStyles,
          vectorSets,
          vectorStyles
        );
    setTikzCode(code);
  }, [exportFormat, legend, samples, grid, gridStep, axes, xUnit, yUnit, use3DLibrary, curveStyles, pointSets, pointStyles, wireSurfaces, wireStyles, vectorSets, vectorStyles, viewport, fnItems, curveLimits]);

  const addExpression = () =>
    setItems((prev) => [
      ...prev,
      {
        kind: "function",
        expr: "",
        color: defaultColors[prev.length % defaultColors.length],
        width: 1.5,
        visible: true,
        limits: {},
      },
    ]);
  const removeItem = (idx: number) =>
    setItems((prev) => prev.filter((_, i) => i !== idx));
  const updateExpression = (idx: number, value: string) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, expr: value } : it)));
  const updateItem = (idx: number, patch: Partial<ExprItem>) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const parseNumOrUndef = (v: string) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : undefined;
  };

  const downloadTikz = () => {
    const blob = new Blob([tikzCode], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "texgraph.tex";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="w-full max-w-7xl mx-auto p-4 sm:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_360px] gap-4 sm:gap-6 min-h-[70vh]">
        <aside className="border rounded-md p-3 sm:p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Expressions</h2>
            <button
              onClick={addExpression}
              className="text-sm px-2 py-1 border rounded hover:bg-foreground/5"
            >
              + Add
            </button>
          </div>
          <div className="space-y-3">
            {items.map((it, i) => (
              <div key={i} className="space-y-2">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs justify-between">
                    <label className="flex items-center gap-2">
                      Type
                      <select
                        value={it.kind}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((p, j) => (j === i ? { ...p, kind: e.target.value as ExprItem["kind"] } : p))
                          )
                        }
                        className="px-1 py-0.5 border rounded bg-background"
                      >
                        <option value="function">Function</option>
                        <option value="function3d">Function 3D</option>
                        <option value="points2d">Points 2D</option>
                        <option value="points3d">Points 3D</option>
                        <option value="vectors2d">Vectors 2D</option>
                        <option value="vectors3d">Vectors 3D</option>
                      </select>
                    </label>
                    <button
                      onClick={() => removeItem(i)}
                      className="ml-2 text-xs px-2 py-0.5 border rounded hover:bg-foreground/5 text-red-600"
                      aria-label={`Remove expression ${i + 1}`}
                    >
                      Remove
                    </button>
                  </div>
                  {it.kind === "function" || it.kind === "function3d" ? (
                    <input
                      value={it.expr}
                      onChange={(e) => updateExpression(i, e.target.value)}
                      placeholder={it.kind === "function3d" ? "z = f(x, y)" : "y = f(x)"}
                      className="w-full px-2 py-1 border rounded bg-background"
                    />
                  ) : (
                    <textarea
                      value={it.pointsText ?? ""}
                      onChange={(e) => updateItem(i, { pointsText: e.target.value })}
                      placeholder={
                        it.kind === "points2d"
                          ? "(x,y); ...  or one per line: x,y"
                          : it.kind === "points3d"
                          ? "(x,y,z); ...  or one per line: x,y,z"
                          : it.kind === "vectors2d"
                          ? "(x1,y1)->(x2,y2); or x2,y2 for origin; one per line"
                          : "(x1,y1,z1)->(x2,y2,z2); or x2,y2,z2 for origin; one per line"
                      }
                      className="w-full px-2 py-1 border rounded bg-background h-20 text-xs"
                    />
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={it.visible}
                      onChange={(e) => updateItem(i, { visible: e.target.checked })}
                    />
                    Show
                  </label>
                  <label className="flex items-center gap-2">
                    Color
                    <input
                      type="color"
                      value={it.color}
                      onChange={(e) => updateItem(i, { color: e.target.value })}
                      className="w-6 h-6 p-0 border rounded"
                      aria-label="curve color"
                    />
                  </label>
                  {it.kind === "points2d" || it.kind === "points3d" ? (
                    <label className="flex items-center gap-2">
                      Point r
                      <input
                        type="number"
                        min={0.5}
                        max={10}
                        step={0.5}
                        value={it.pointRadius ?? 2}
                        onChange={(e) => updateItem(i, { pointRadius: Number(e.target.value) || 2 })}
                        className="w-16 px-1 py-0.5 border rounded bg-background"
                      />
                    </label>
                  ) : (
                    <label className="flex items-center gap-2">
                      Width
                      <input
                        type="number"
                        min={0.5}
                        max={6}
                        step={0.5}
                        value={it.width}
                        onChange={(e) => updateItem(i, { width: Number(e.target.value) || 1.5 })}
                        className="w-16 px-1 py-0.5 border rounded bg-background"
                      />
                    </label>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-1">
                    <span className="opacity-70">x ∈</span>
                    <span className="opacity-70">[</span>
                    <input
                      type="number"
                      value={items[i].limits?.xMin ?? ""}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, j) =>
                            j === i ? { ...it, limits: { ...it.limits, xMin: parseNumOrUndef(e.target.value) } } : it
                          )
                        )
                      }
                      className="w-16 sm:w-20 px-1 py-0.5 border rounded bg-background"
                      placeholder="-inf"
                    />
                    <span className="opacity-70">,</span>
                    <input
                      type="number"
                      value={items[i].limits?.xMax ?? ""}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, j) =>
                            j === i ? { ...it, limits: { ...it.limits, xMax: parseNumOrUndef(e.target.value) } } : it
                          )
                        )
                      }
                      className="w-16 sm:w-20 px-1 py-0.5 border rounded bg-background"
                      placeholder="+inf"
                    />
                    <span className="opacity-70">]</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="opacity-70">y ∈</span>
                    <span className="opacity-70">[</span>
                    <input
                      type="number"
                      value={items[i].limits?.yMin ?? ""}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, j) =>
                            j === i ? { ...it, limits: { ...it.limits, yMin: parseNumOrUndef(e.target.value) } } : it
                          )
                        )
                      }
                      className="w-16 sm:w-20 px-1 py-0.5 border rounded bg-background"
                      placeholder="-inf"
                    />
                    <span className="opacity-70">,</span>
                    <input
                      type="number"
                      value={items[i].limits?.yMax ?? ""}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, j) =>
                            j === i ? { ...it, limits: { ...it.limits, yMax: parseNumOrUndef(e.target.value) } } : it
                          )
                        )
                      }
                      className="w-16 sm:w-20 px-1 py-0.5 border rounded bg-background"
                      placeholder="+inf"
                    />
                    <span className="opacity-70">]</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <hr className="my-4 border-foreground/10" />
          <div className="space-y-3">
            <h3 className="font-semibold">Settings</h3>
            <div className="flex flex-col gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Grid
              </label>
              <label className="flex items-center gap-2">
                Step
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={gridStep}
                  onChange={(e) => setGridStep(Number(e.target.value) || 1)}
                  className="w-20 px-1 py-0.5 border rounded bg-background"
                />
              </label>
              <label className="flex items-center gap-2">
                Interaction
                <select
                  value={interactionMode}
                  onChange={(e) => setInteractionMode(e.target.value as "pan" | "rotate")}
                  className="px-1 py-0.5 border rounded bg-background"
                >
                  <option value="pan">Pan</option>
                  <option value="rotate">Rotate</option>
                </select>
              </label>
            </div>
            <div className="space-y-2 text-sm">
              <div className="font-medium">3D View</div>
              <div className="flex items-center gap-3 flex-wrap">
                <label className="flex items-center gap-2">
                  Yaw
                  <input
                    type="number"
                    value={projYaw}
                    onChange={(e) => setProjYaw(Number(e.target.value) || 0)}
                    className="w-20 px-1 py-0.5 border rounded bg-background"
                  />
                </label>
                <label className="flex items-center gap-2">
                  Pitch
                  <input
                    type="number"
                    value={projPitch}
                    onChange={(e) => setProjPitch(Number(e.target.value) || 0)}
                    className="w-20 px-1 py-0.5 border rounded bg-background"
                  />
                </label>
                <label className="flex items-center gap-2">
                  z-scale
                  <input
                    type="number"
                    step={0.1}
                    value={projZScale}
                    onChange={(e) => setProjZScale(Number(e.target.value) || 1)}
                    className="w-20 px-1 py-0.5 border rounded bg-background"
                  />
                </label>
                <button
                  type="button"
                  className="py-1 px-2 border ml-8 rounded hover:bg-foreground/5 text-xs"
                  onClick={() => {
                    setProjYaw(45);
                    setProjPitch(30);
                    setProjZScale(1);
                  }}
                  aria-label="Reset 3D view"
                >
                  Reset
                </button>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <div className="font-medium">Export</div>
              <div className="flex items-center gap-3 flex-wrap">
                <label className="flex items-center gap-2">
                  Format
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as "tikz" | "pgfplots")}
                    className="px-1 py-0.5 border rounded bg-background"
                  >
                    <option value="pgfplots">pgfplots (analytic \addplot)</option>
                    <option value="tikz">TikZ (baked coordinates)</option>
                  </select>
                </label>
                {exportFormat === "pgfplots" && (
                  <>
                    <label className="flex items-center gap-2">
                      Legend
                      <input
                        type="checkbox"
                        checked={legend}
                        onChange={(e) => setLegend(e.target.checked)}
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      Samples
                      <input
                        type="number"
                        min={50}
                        max={4000}
                        step={50}
                        value={samples}
                        onChange={(e) => setSamples(Number(e.target.value) || 200)}
                        className="w-24 px-1 py-0.5 border rounded bg-background"
                      />
                    </label>
                  </>
                )}
              </div>
            </div>
          </div>
        </aside>

      <section className="border rounded-md relative overflow-hidden">
        {grid && (
          <div
            className="absolute inset-0 bg-[linear-gradient(to_right,rgba(125,125,125,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(125,125,125,0.12)_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none"
            style={{ backgroundSize: `${Math.max(4, viewport.ppu * gridStep)}px ${Math.max(4, viewport.ppu * gridStep)}px` }}
          />
        )}
        <div ref={centerRef} className="h-[480px] sm:h-[560px] lg:h-[640px]">
          <GraphCanvas
            viewport={viewport}
            onViewportChange={setViewport}
            plots={plotFns}
            onSamples={handleSamples}
            styles={curveStyles}
            curveLimits={curveLimits}
            pointSets={pointSets}
            pointStyles={pointStyles}
            pointLimits={pointLimits}
            wireSurfaces={wireSurfaces}
            wireStyles={wireStyles}
            vectorSets={vectorSets}
            vectorStyles={vectorStyles}
            vectorLimits={vectorLimits}
            interactionMode={interactionMode}
            onRotate={(dYaw, dPitch) => {
              setProjYaw((v) => wrapDeg(v + dYaw));
              setProjPitch((v) => clamp(v + dPitch, -89, 89));
            }}
            showAxes={axes}
          />
        </div>
      </section>

        <aside className="border rounded-md p-3 sm:p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">LaTeX Output</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigator.clipboard.writeText(tikzCode)}
                className="text-sm px-2 py-1 border rounded hover:bg-foreground/5"
              >
                Copy
              </button>
              <button
                onClick={downloadTikz}
                className="text-sm px-2 py-1 border rounded hover:bg-foreground/5"
              >
                Download .tex
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={tikzCode}
            spellCheck={false}
            className="w-full h-[480px] sm:h-[560px] lg:h-[640px] font-mono text-xs p-2 border rounded bg-background"
          />
        </aside>
      </div>
    </div>
  );
}
