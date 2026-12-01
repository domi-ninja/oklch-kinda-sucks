import { converter } from "culori";
import {
  cssColor,
  percentColor,
  parseCssColor,
  round,
  sampleColor,
  type Color,
} from "./color";
import { clampChannel, clampColor } from "./colorBounds";
import type { PickerMode } from "./workspace";
const toLch = converter("lch");
const toHsl = converter("hsl");
const toOklch = converter("oklch");
export type Coordinates = [number, number, number];
const coordinateCache = new WeakMap<
  Color,
  Partial<Record<PickerMode, Coordinates>>
>();
export const cssFunctions = {
  RGB: "rgb",
  HSL: "hsl",
  HCL: "lch",
  OKHCL: "oklch",
} satisfies Record<PickerMode, string>;

export function pickerModeLabel(mode: PickerMode) {
  return cssFunctions[mode].toUpperCase();
}

export function pickerExpression(
  color: Color,
  mode: PickerMode,
  percent = false,
) {
  if (!percent) {
    if (mode === "RGB") return sampleColor(cssColor(color)).hex;
    if (mode === "OKHCL") return cssColor(color);
    const [x, y, z] = coordinates(color, mode);
    return coordinateCss(
      [round(x, 3), round(y, 3), round(z, 3)],
      mode,
      round(color.a),
    );
  }
  if (mode === "OKHCL") return percentColor(color);
  const values = coordinates(color, mode).map((value, index) =>
    mode !== "RGB" && index === 0
      ? `${round(value, 3)}deg`
      : `${round((value / channels[mode][index].max) * 100, 2)}%`,
  );
  if (mode === "HCL") values.reverse();
  return `${cssFunctions[mode]}(${values.join(" ")} / ${round(color.a * 100, 2)}%)`;
}

// Both field styles accept CSS syntax; formatting is independent of parsing.
export function parsePickerExpression(
  text: string,
  mode: PickerMode,
): Color | null {
  const parsed = parseCssColor(text);
  const expectedMode = cssFunctions[mode];
  if (!parsed || parsed.mode !== expectedMode) return null;
  const alpha = parsed.alpha ?? 1;
  let values: Coordinates;
  switch (parsed.mode) {
    case "rgb":
      values = [
        (parsed.r ?? 0) * 255,
        (parsed.g ?? 0) * 255,
        (parsed.b ?? 0) * 255,
      ];
      break;
    case "hsl":
      values = [parsed.h ?? 0, (parsed.s ?? 0) * 100, (parsed.l ?? 0) * 100];
      break;
    case "lch":
    case "oklch":
      values = [parsed.h ?? 0, parsed.c ?? 0, parsed.l ?? 0];
      break;
    default:
      return null;
  }
  if (![...values, alpha].every(Number.isFinite)) return null;
  if (mode !== "RGB") values[0] = ((values[0] % 360) + 360) % 360;
  return fromCoordinates(values, mode, alpha);
}
export function coordinates(color: Color, mode: PickerMode): Coordinates {
  let cached = coordinateCache.get(color);
  if (!cached) {
    cached = {};
    coordinateCache.set(color, cached);
  }
  return (cached[mode] ??= clampCoordinates(
    calculateCoordinates(clampColor(color), mode),
    mode,
  ));
}
export function clampCoordinates(
  values: Coordinates,
  mode: PickerMode,
): Coordinates {
  const [x, y, z] = values.map((value, index) =>
    clampChannel(value, channels[mode][index].max),
  );
  return [x, y, z];
}
function calculateCoordinates(color: Color, mode: PickerMode): Coordinates {
  if (mode === "OKHCL") return [color.h, color.c, color.l];
  if (mode === "HCL") {
    const c = toLch({ mode: "oklch", ...color });
    return [c.h ?? color.h, c.c, c.l];
  }
  // RGB and HSL describe the browser's opaque sRGB result, without alpha readback loss.
  if (mode === "RGB") {
    const [r, g, b] = sampleColor(cssColor({ ...color, a: 1 })).channels;
    return [r, g, b];
  }
  const [r, g, b] = coordinates(color, "RGB");
  const c = toHsl({ mode: "rgb", r: r / 255, g: g / 255, b: b / 255 });
  return [c.h ?? color.h, c.s * 100, c.l * 100];
}
export function coordinateCss(
  [x, y, z]: Coordinates,
  mode: PickerMode,
  alpha = 1,
) {
  if (mode === "RGB") return `rgb(${x} ${y} ${z} / ${alpha})`;
  if (mode === "HSL") return `hsl(${x} ${y}% ${z}% / ${alpha})`;
  if (mode === "HCL") return `lch(${z} ${y} ${x} / ${alpha})`;
  return `oklch(${z} ${y} ${x} / ${alpha})`;
}
export function fromCoordinates(
  values: Coordinates,
  mode: PickerMode,
  a: number,
): Color {
  const [x, y, z] = clampCoordinates(values, mode);
  if (mode === "OKHCL") return clampColor({ h: x, c: y, l: z, a });
  const c =
    mode === "RGB"
      ? toOklch({ mode: "rgb", r: x / 255, g: y / 255, b: z / 255 })
      : mode === "HSL"
        ? toOklch({ mode: "hsl", h: x, s: y / 100, l: z / 100 })
        : toOklch({ mode: "lch", h: x, c: y, l: z });
  return clampColor({ l: c.l, c: c.c, h: c.h ?? 0, a });
}
export const channels = {
  RGB: [
    { name: "Red", max: 255, unit: "", step: 1 },
    { name: "Green", max: 255, unit: "", step: 1 },
    { name: "Blue", max: 255, unit: "", step: 1 },
  ],
  HSL: [
    { name: "Hue", max: 360, unit: "°", step: 0.1 },
    { name: "Saturation", max: 100, unit: "%", step: 0.1 },
    { name: "Lightness", max: 100, unit: "%", step: 0.1 },
  ],
  HCL: [
    { name: "Hue", max: 360, unit: "°", step: 0.1 },
    { name: "Chroma", max: 150, unit: "", step: 0.1 },
    { name: "Lightness", max: 100, unit: "%", step: 0.1 },
  ],
  OKHCL: [
    { name: "Hue", max: 360, unit: "°", step: 0.1 },
    { name: "Chroma", max: 0.4, unit: "", step: 0.001 },
    { name: "Lightness", max: 1, unit: "", step: 0.001 },
  ],
} satisfies Record<
  PickerMode,
  { name: string; max: number; unit: string; step: number }[]
>;
