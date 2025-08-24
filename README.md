# TexGraph

Graph math expressions interactively and export clean LaTeX code (TikZ or pgfplots).

https://github.com/zeuzmakessoftware/texgraph

## Features

- __2D functions__: sample and render multiple `y = f(x)` expressions.
- __3D surfaces (wireframe)__: render `z = f(x,y)` as 2D-projected wireframes (yaw/pitch/z-scale controls).
- __Points & vectors__: plot points and vectors in 2D, or 3D projected to 2D.
- __Export__: one-click copy/download to TikZ (baked coordinates) or pgfplots (analytic `\addplot`).
- __Per-series styling__: color, width, visibility, point radius.
- __Viewport aware__: exports honor current axis bounds.

## Input formats

- __Function 2D__: `y = sin(x)` or just `sin(x)` (JS-like syntax, powered by `expr-eval`).
- __Function 3D__: `z = x^2 + y^2`.
- __Points 2D__: `(x,y); (1,2)` or line-separated `x,y`.
- __Points 3D__: `(x,y,z)` list; projected to 2D.
- __Vectors 2D__: `(x1,y1)->(x2,y2)` or `x2,y2` for origin. One per line or `;`-separated.
- __Vectors 3D__: `(x1,y1,z1)->(x2,y2,z2)` or `x2,y2,z2` for origin.

## Export details

- __TikZ__: emits `\draw` and `\fill` with baked coordinates in current viewport; optional grid/axes; optional `\usetikzlibrary{3d}` when using 3D.
- __pgfplots__: emits analytic `\addplot` with `domain=...` and `samples=...`. Trig args are wrapped with `deg(...)` for LaTeX compatibility.

## Development

```bash
pnpm install
pnpm dev
# open http://localhost:3000
```

## Tech stack

- Next.js App Router
- React 19
- Tailwind CSS (v4) for minimal styling
- `expr-eval` for expression parsing

## Project structure

- `app/page.tsx` — UI, state, and wiring for plotting and export
- `app/components/GraphCanvas.tsx` — sampling, pan/zoom/rotate, and SVG rendering
- `app/lib/tikz.ts` — TikZ and pgfplots exporters
- `app/lib/parse.ts` — text parsers for points/vectors (2D/3D)
- `app/lib/math3d.ts` — projection and math helpers
- `app/lib/types.ts` — shared types

## License

MIT — see `LICENSE`.
