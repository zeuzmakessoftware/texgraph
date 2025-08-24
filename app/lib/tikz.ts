import type { CurveSamples, Viewport } from "../components/GraphCanvas";

export type TikzOptions = {
  xUnit?: string;
  yUnit?: string;
  grid?: boolean;
  gridStep?: number;
  axes?: boolean;
  use3DLibrary?: boolean;
};

export type CurveStyle = {
  visible?: boolean;
  color?: string;
  width?: number;
  pointRadius?: number;
};

function viewportBounds(vp: Viewport) {
  const xHalf = vp.width / (2 * vp.ppu);
  const yHalf = vp.height / (2 * vp.ppu);
  return {
    xmin: vp.cx - xHalf,
    xmax: vp.cx + xHalf,
    ymin: vp.cy - yHalf,
    ymax: vp.cy + yHalf,
  };
}

function fmt(n: number) {
  if (!Number.isFinite(n)) return "nan";
  const s = n.toFixed(6);
  return parseFloat(s).toString();
}

function tikzColorOpt(color?: string) {
  if (!color) return null;
  if (color.startsWith("#") && color.length === 7) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `color={rgb,255:red,${r};green,${g};blue,${b}}`;
  }
  return `color=${color}`;
}

function tikzFillOpt(color?: string) {
  if (!color) return null;
  if (color.startsWith("#") && color.length === 7) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `fill={rgb,255:red,${r};green,${g};blue,${b}}`;
  }
  return `fill=${color}`;
}

export function buildTikz(
  vp: Viewport,
  curves: CurveSamples[],
  opts: TikzOptions = {},
  styles?: CurveStyle[],
  pointSets?: { x: number; y: number }[][],
  pointStyles?: CurveStyle[],
  wireSurfaces?: { x: number; y: number }[][][],
  wireStyles?: CurveStyle[],
  vectorSets?: { from: { x: number; y: number }; to: { x: number; y: number } }[][],
  vectorStyles?: CurveStyle[]
) {
  const { xmin, xmax, ymin, ymax } = viewportBounds(vp);
  const xUnit = opts.xUnit ?? "cm";
  const yUnit = opts.yUnit ?? "cm";
  const grid = opts.grid ?? true;
  const gridStep = opts.gridStep ?? 1;
  const axes = opts.axes ?? true;

  const lines: string[] = [];
  if (opts.use3DLibrary) {
    lines.push("\\usetikzlibrary{3d}");
  }
  lines.push(`\\begin{tikzpicture}[x=1${xUnit},y=1${yUnit}]`);

  if (grid) {
    lines.push(
      `  \\draw[step=${fmt(gridStep)},help lines] (${fmt(xmin)},${fmt(ymin)}) grid (${fmt(xmax)},${fmt(ymax)});`
    );
  }

  if (axes) {
    lines.push(`  \\draw[->] (${fmt(xmin)},0) -- (${fmt(xmax)},0);`);
    lines.push(`  \\draw[->] (0,${fmt(ymin)}) -- (0,${fmt(ymax)});`);
  }

  curves.forEach((c, i) => {
    const st = styles?.[i];
    if (st && st.visible === false) return;
    const colorOpt = tikzColorOpt(st?.color || undefined);
    const widthOpt = st?.width ? `line width=${fmt(st.width)}pt` : null;
    const drawOpts = ["smooth", colorOpt, widthOpt].filter(Boolean).join(",");
    const coords: string[] = [];
    for (const p of c.points) {
      if (!Number.isFinite(p.y)) {
        if (coords.length > 0) {
          lines.push(`  \\draw[${drawOpts}] plot coordinates { ${coords.join(" ")} };`);
          coords.length = 0;
        }
        continue;
      }
      coords.push(`(${fmt(p.x)},${fmt(p.y)})`);
    }
    if (coords.length > 0) {
      lines.push(`  \\draw[${drawOpts}] plot coordinates { ${coords.join(" ")} };`);
    }
  });

  if (pointSets && pointSets.length) {
    pointSets.forEach((set, i) => {
      const st = pointStyles?.[i];
      if (st && st.visible === false) return;
      const fillOpt = tikzFillOpt(st?.color || undefined);
      const r = st?.pointRadius != null ? `${fmt(st.pointRadius)}pt` : `1.8pt`;
      const optsStr = [fillOpt].filter(Boolean).join(",");
      set.forEach((p) => {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
        lines.push(`  \\fill[${optsStr}] (${fmt(p.x)},${fmt(p.y)}) circle[radius=${r}];`);
      });
    });
  }

  if (wireSurfaces && wireSurfaces.length) {
    wireSurfaces.forEach((wireLines, i) => {
      const st = wireStyles?.[i];
      if (st && st.visible === false) return;
      const colorOpt = tikzColorOpt(st?.color || undefined);
      const widthOpt = st?.width ? `line width=${fmt(st.width)}pt` : null;
      const drawOpts = [colorOpt, widthOpt].filter(Boolean).join(",");
      wireLines.forEach((poly) => {
        const coords = poly
          .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
          .map((p) => `(${fmt(p.x)},${fmt(p.y)})`)
          .join(" ");
        if (coords.length > 0) {
          lines.push(`  \\draw[${drawOpts}] plot coordinates { ${coords} };`);
        }
      });
    });
  }

  if (vectorSets && vectorSets.length) {
    vectorSets.forEach((set, i) => {
      const st = vectorStyles?.[i];
      if (st && st.visible === false) return;
      const colorOpt = tikzColorOpt(st?.color || undefined);
      const widthOpt = st?.width ? `line width=${fmt(st.width)}pt` : null;
      const drawOpts = ["->", colorOpt, widthOpt].filter(Boolean).join(",");
      set.forEach((v) => {
        const a = v.from, b = v.to;
        if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return;
        lines.push(`  \\draw[${drawOpts}] (${fmt(a.x)},${fmt(a.y)}) -- (${fmt(b.x)},${fmt(b.y)});`);
      });
    });
  }

  lines.push("\\end{tikzpicture}");
  return lines.join("\n");
}

function toPgfExpr(src: string) {
  let s = (src || "").trim().replace(/^y\s*=\s*/i, "");
  if (!s) return s;

  const wrapTrigArgs = (input: string, fn: "sin" | "cos" | "tan") => {
    let out = "";
    let i = 0;
    while (i < input.length) {
      const isWordBoundary = i === 0 || !/[A-Za-z_]/.test(input[i - 1]);
      if (isWordBoundary && input.startsWith(fn, i)) {
        out += fn;
        i += fn.length;
        while (i < input.length && /\s/.test(input[i])) {
          out += input[i++];
        }
        if (input[i] === "(") {
          out += "(";
          i++;
          const start = i;
          let depth = 1;
          while (i < input.length && depth > 0) {
            if (input[i] === "(") depth++;
            else if (input[i] === ")") depth--;
            i++;
          }
          const end = i - 1;
          const inner = input.slice(start, end);
          out += "deg(" + inner + ")";
          out += ")";
          continue;
        }
      }
      out += input[i++];
    }
    return out;
  };

  s = wrapTrigArgs(s, "sin");
  s = wrapTrigArgs(s, "cos");
  s = wrapTrigArgs(s, "tan");
  return s;
}

export function buildPgfplots(
  vp: Viewport,
  fnExprs: string[],
  opts: TikzOptions & { samples?: number; legend?: boolean } = {},
  styles?: CurveStyle[],
  functionLimits?: { xMin?: number; xMax?: number; yMin?: number; yMax?: number }[],
  pointSets?: { x: number; y: number }[][],
  pointStyles?: CurveStyle[],
  vectorSets?: { from: { x: number; y: number }; to: { x: number; y: number } }[][],
  vectorStyles?: CurveStyle[]
) {
  const { xmin, xmax, ymin, ymax } = viewportBounds(vp);
  const axes = opts.axes ?? true;
  const grid = opts.grid ?? true;
  const samples = Math.max(100, Math.min(1600, Math.floor(opts.samples ?? vp.width)));

  const axisOpts: string[] = [];
  if (axes) axisOpts.push("axis lines=middle");
  axisOpts.push("xlabel=$x$", "ylabel=$y$");
  if (grid) axisOpts.push("grid=both", "grid style={help lines}");
  axisOpts.push(`xmin=${fmt(xmin)}`, `xmax=${fmt(xmax)}`, `ymin=${fmt(ymin)}`, `ymax=${fmt(ymax)}`);
  if (opts.legend !== false) {
    axisOpts.push("legend pos=north east");
  }

  const lines: string[] = [];
  lines.push("\\begin{tikzpicture}");
  lines.push(`  \\begin{axis}[${axisOpts.join(", ")}]`);

  fnExprs.forEach((raw, i) => {
    const st = styles?.[i];
    const lim = functionLimits?.[i] ?? {};
    const expr = toPgfExpr(raw);
    if (!expr) return;
    if (st && st.visible === false) return;
    const colorOpt = tikzColorOpt(st?.color || undefined);
    const widthOpt = st?.width ? `line width=${fmt(st.width)}pt` : undefined;
    const plotOpts = [colorOpt, widthOpt].filter(Boolean).join(",");
    const domain = `domain=${fmt(lim.xMin ?? xmin)}:${fmt(lim.xMax ?? xmax)}`;
    const sampleOpt = `samples=${samples}`;
    const addPlotOpts = [plotOpts, domain, sampleOpt].filter(Boolean).join(", ");
    lines.push(`    \\addplot[${addPlotOpts}] {${expr}};`);

    const legendText = (raw || "").trim();
    if (opts.legend !== false && legendText) {
      lines.push(`    \\addlegendentry{$${legendText.replace(/\\/g, "\\\\")}$}`);
    }
  });

  if (pointSets && pointSets.length) {
    pointSets.forEach((set, i) => {
      const st = pointStyles?.[i];
      if (st && st.visible === false) return;
      const fillOpt = st?.color ? `mark options={${tikzFillOpt(st.color)}}` : undefined;
      const r = st?.pointRadius != null ? `${fmt(st.pointRadius)}pt` : `1.8pt`;
      const markOpts = [fillOpt, `only marks`, `mark=*`, `mark size=${r}`].filter(Boolean).join(", ");
      const coords = set
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
        .map((p) => `(${fmt(p.x)},${fmt(p.y)})`)
        .join(" ");
      if (coords.length > 0) {
        lines.push(`    \\addplot[${markOpts}] coordinates { ${coords} };`);
      }
    });
  }

  if (vectorSets && vectorSets.length) {
    vectorSets.forEach((set, i) => {
      const st = vectorStyles?.[i];
      if (st && st.visible === false) return;
      const colorOpt = tikzColorOpt(st?.color || undefined);
      const widthOpt = st?.width ? `line width=${fmt(st.width)}pt` : null;
      const drawOpts = ["->", colorOpt, widthOpt].filter(Boolean).join(",");
      set.forEach((v) => {
        const a = v.from, b = v.to;
        if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return;
        lines.push(`    \\draw[${drawOpts}] (axis cs:${fmt(a.x)},${fmt(a.y)}) -- (axis cs:${fmt(b.x)},${fmt(b.y)});`);
      });
    });
  }

  lines.push("  \\end{axis}");
  lines.push("\\end{tikzpicture}");
  return lines.join("\n");
}
