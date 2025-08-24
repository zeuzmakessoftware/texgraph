export type Point2D = { x: number; y: number };

export type Vec = { from: Point2D; to: Point2D };

export type ExprItem = {
  kind: "function" | "function3d" | "points2d" | "points3d" | "vectors2d" | "vectors3d";
  expr: string;
  pointsText?: string;
  pointRadius?: number;
  color: string;
  width: number;
  visible: boolean;
  limits?: { xMin?: number; xMax?: number; yMin?: number; yMax?: number };
};
