export type Color = "red" | "green" | "blue";

export type Point = {
  x: number;
  y: number;
  z?: number;
};

export type Shape = {
  type: "circle" | "rectangle" | "triangle";
  color: Color;
  position: Point;
  area: number;
};

export type Configuration = {
  enabled: boolean;
  settings: Record<string, string | number | boolean>;
  features: string[];
};
