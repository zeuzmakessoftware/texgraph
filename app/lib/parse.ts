import type { Point2D, Vec } from "./types";

export function parsePoints2D(text?: string): Point2D[] {
  if (!text) return [];
  const parts = text
    .replace(/[()]/g, " ")
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const pts: Point2D[] = [];
  for (const p of parts) {
    const nums = p
      .replace(/\s+/g, " ")
      .split(/[ ,]+/)
      .filter(Boolean)
      .map((v) => Number(v));
    if (nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1])) {
      pts.push({ x: nums[0], y: nums[1] });
    }
  }
  return pts;
}

export function parsePoints3D(text: string | undefined, project3D: (x: number, y: number, z: number) => Point2D): Point2D[] {
  if (!text) return [];
  const parts = text
    .replace(/[()]/g, " ")
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const pts: Point2D[] = [];
  for (const p of parts) {
    const nums = p
      .replace(/\s+/g, " ")
      .split(/[ ,]+/)
      .filter(Boolean)
      .map((v) => Number(v));
    if (nums.length >= 3 && nums.every((n) => Number.isFinite(n))) {
      const pr = project3D(nums[0], nums[1], nums[2]);
      pts.push(pr);
    }
  }
  return pts;
}

export function parseVectors2D(text?: string): Vec[] {
  if (!text) return [];
  const rows = text.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  const out: Vec[] = [];
  for (const row of rows) {
    const arrowIdx = row.indexOf("->");
    if (arrowIdx >= 0) {
      const left = row.slice(0, arrowIdx).replace(/[()]/g, " ").trim();
      const right = row.slice(arrowIdx + 2).replace(/[()]/g, " ").trim();
      const a = left.split(/[ ,]+/).map((v) => Number(v));
      const b = right.split(/[ ,]+/).map((v) => Number(v));
      if (a.length >= 2 && b.length >= 2 && a.every(Number.isFinite) && b.every(Number.isFinite)) {
        out.push({ from: { x: a[0], y: a[1] }, to: { x: b[0], y: b[1] } });
      }
    } else {
      const a = row.replace(/[()]/g, " ").split(/[ ,]+/).map((v) => Number(v));
      if (a.length >= 2 && a.every(Number.isFinite)) {
        out.push({ from: { x: 0, y: 0 }, to: { x: a[0], y: a[1] } });
      }
    }
  }
  return out;
}

export function parseVectors3D(text: string | undefined, project3D: (x: number, y: number, z: number) => Point2D): Vec[] {
  if (!text) return [];
  const rows = text.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  const out: Vec[] = [];
  for (const row of rows) {
    const arrowIdx = row.indexOf("->");
    if (arrowIdx >= 0) {
      const left = row.slice(0, arrowIdx).replace(/[()]/g, " ").trim();
      const right = row.slice(arrowIdx + 2).replace(/[()]/g, " ").trim();
      const a = left.split(/[ ,]+/).map((v) => Number(v));
      const b = right.split(/[ ,]+/).map((v) => Number(v));
      if (a.length >= 3 && b.length >= 3 && a.every(Number.isFinite) && b.every(Number.isFinite)) {
        const A = project3D(a[0], a[1], a[2]);
        const B = project3D(b[0], b[1], b[2]);
        out.push({ from: A, to: B });
      }
    } else {
      const a = row.replace(/[()]/g, " ").split(/[ ,]+/).map((v) => Number(v));
      if (a.length >= 3 && a.every(Number.isFinite)) {
        const A = project3D(0, 0, 0);
        const B = project3D(a[0], a[1], a[2]);
        out.push({ from: A, to: B });
      }
    }
  }
  return out;
}
