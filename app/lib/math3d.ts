import type { Point2D } from "./types";

export function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

export function wrapDeg(v: number) {
  return ((v % 360) + 360) % 360;
}

export function makeProjector(projYawDeg: number, projPitchDeg: number, projZScale: number) {
  const yaw = (projYawDeg * Math.PI) / 180;
  const pitch = (projPitchDeg * Math.PI) / 180;
  const cz = Math.cos(yaw), sz = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  return (x: number, y: number, z: number): Point2D => {
    const x1 = cz * x - sz * y;
    const y1 = sz * x + cz * y;
    const zScaled = z * projZScale;
    const y2 = cx * y1 - sx * zScaled;
    return { x: x1, y: y2 };
  };
}
