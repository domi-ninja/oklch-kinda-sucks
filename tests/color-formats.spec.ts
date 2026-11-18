import { test, expect } from "@playwright/test";
import { converter } from "culori";
import { cssColor, parseColor, percentColor, type Color } from "../src/color";
import { parseDisplayP3 } from "../src/colorGamut";
import {
  coordinateCss,
  cssFunctions,
  fromCoordinates,
  parsePickerExpression,
  type Coordinates,
} from "../src/pickerModes";
import { pickerModes, type PickerMode } from "../src/workspaceSchema";

const lab = converter("oklab");
function expectSameColor(
  actual: Color | null,
  expected: Color,
  tolerance = 1e-7,
) {
  expect(actual).not.toBeNull();
  const a = lab({ mode: "oklch", ...actual! });
  const b = lab({ mode: "oklch", ...expected });
  expect(Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b)).toBeLessThan(tolerance);
  expect(Math.abs(actual!.a - expected.a)).toBeLessThan(tolerance);
}

const cases = [
  {
    mode: "RGB",
    values: [255, 0, 128],
    alpha: 0.5,
    expressions: [
      "rgb(255 0 128 / .5)",
      "rgb(100% 0% 50.19607843137255% / 50%)",
      "rgba(255, 0, 128, .5)",
      "RGB(2.55e2 0 1.28e2 / 5e1%)",
    ],
  },
  {
    mode: "RGB",
    values: [170, 187, 204],
    alpha: 1,
    expressions: ["#abc", "#AABBCC", "rgb(170,187,204)"],
  },
  {
    mode: "RGB",
    values: [170, 187, 204],
    alpha: 221 / 255,
    expressions: ["#abcd", "#AABBCCDD"],
  },
  {
    mode: "HSL",
    values: [180, 50, 25],
    alpha: 0.5,
    expressions: [
      "hsl(180 50% 25% / .5)",
      "hsl(180deg 50% 25% / 50%)",
      "hsl(.5turn 50% 25% / 50%)",
      "hsl(200grad 50% 25% / 50%)",
      `hsl(${Math.PI}rad 50% 25% / 50%)`,
      "hsla(180,50%,25%,.5)",
      "hsl(-180deg 50% 25% / 50%)",
      "hsl(900deg 50% 25% / 50%)",
    ],
  },
  {
    mode: "HCL",
    values: [180, 30, 60],
    alpha: 0.5,
    expressions: [
      "lch(60 30 180 / .5)",
      "lch(60% 20% 180deg / 50%)",
      "lch(60% 30 .5turn / .5)",
      "lch(60 20% 200grad / 50%)",
      `lch(60% 20% ${Math.PI}rad / 50%)`,
      "LCH(6e1% 2e1% -180deg / 5e1%)",
    ],
  },
  {
    mode: "OKHCL",
    values: [180, 0.08, 0.6],
    alpha: 0.5,
    expressions: [
      "oklch(.6 .08 180 / .5)",
      "oklch(60% 20% 180deg / 50%)",
      "oklch(60% .08 .5turn / .5)",
      "oklch(.6 20% 200grad / 50%)",
      `oklch(60% 20% ${Math.PI}rad / 50%)`,
      "OKLCH(6e1% 2e1% -180deg / 5e1%)",
    ],
  },
] satisfies {
  mode: PickerMode;
  values: Coordinates;
  alpha: number;
  expressions: string[];
}[];

test("CSS formats parse hex, percentages, mixed units, angles, alpha and exponents", () => {
  for (const { mode, values, alpha, expressions } of cases) {
    const expected = fromCoordinates(values, mode, alpha);
    for (const expression of expressions) {
      expectSameColor(parsePickerExpression(expression, mode), expected);
      if (mode === "OKHCL") expectSameColor(parseColor(expression), expected);
    }
    const opaque = coordinateCss(values, mode);
    expectSameColor(parsePickerExpression(opaque, mode), { ...expected, a: 1 });
  }
  const color = { l: 0.7, c: 0.15, h: 150, a: 0.5 };
  expect(percentColor(color)).toBe("oklch(70% 37.5% 150deg / 50%)");
  expectSameColor(parseColor(percentColor(color)), color);
  expectSameColor(
    parseDisplayP3("COLOR(DISPLAY-P3 0.2 0.5 0.3 / 50%)"),
    parseDisplayP3("color(display-p3 0.2 0.5 0.3 / .5)")!,
  );
});

test("invalid hue percentages, malformed colors and wrong color spaces are rejected", () => {
  for (const mode of ["HSL", "HCL", "OKHCL"] as const) {
    const fn = cssFunctions[mode];
    const invalid = mode === "HSL" ? "hsl(50% 50% 50%)" : `${fn}(60% 20% 50%)`;
    expect(parsePickerExpression(invalid, mode)).toBeNull();
    for (const text of [
      `${fn}(60% 20% 180degrees)`,
      `${fn}(bad)`,
      "rgb(1 2 3)",
    ])
      expect(parsePickerExpression(text, mode)).toBeNull();
  }
  expect(parseColor("oklch(60% 20% 50%)")).toBeNull();
  for (const text of [
    "#12",
    "#gg0000",
    "rgb(1 2)",
    "rgb(1 2 3 / nope)",
    "oklch(.6 .1 180)",
  ])
    expect(parsePickerExpression(text, "RGB")).toBeNull();
});

test("both editor styles produce browser-valid CSS and preserve color when resubmitted", async ({
  page,
}) => {
  await page.goto("/#color=.6,.08,180,.5&pickers=OKHCL");
  for (const mode of pickerModes) {
    await page.getByLabel("Picker mode", { exact: true }).selectOption(mode);
    const fixture = cases.find((entry) => entry.mode === mode)!;
    const name = cssFunctions[mode].toUpperCase();
    const native = page.getByLabel(`${name} value`, { exact: true });
    const percent = page.getByLabel(`${name} percentage value`, {
      exact: true,
    });
    const p3 = page.getByLabel("Display P3 value", { exact: true });
    await native.fill(fixture.expressions[0]);
    await native.press("Enter");
    const expected = fromCoordinates(fixture.values, mode, fixture.alpha);
    for (const field of [native, percent, p3]) {
      const expression = await field.inputValue();
      expect(
        await page.evaluate(
          (value) => CSS.supports("color", value),
          expression,
        ),
        expression,
      ).toBe(true);
      expectSameColor(
        field === p3
          ? parseDisplayP3(expression)
          : parsePickerExpression(expression, mode),
        expected,
        0.003,
      );
      await field.press("Enter");
      await expect(field).toHaveAttribute("aria-invalid", "false");
    }
    // Percent-style inputs also accept CSS angles and omitted alpha, independently of formatting.
    const opaque = coordinateCss(fixture.values, mode).replace(" / 1", "");
    await percent.fill(opaque);
    await percent.press("Enter");
    await expect(percent).toHaveAttribute("aria-invalid", "false");
    await expect(
      page.getByRole("spinbutton", { name: "Alpha value", exact: true }),
    ).toHaveValue("1");
    if (mode !== "RGB") {
      const before = await native.inputValue();
      const invalid =
        mode === "HSL"
          ? "hsl(50% 50% 50%)"
          : `${cssFunctions[mode]}(60% 20% 50%)`;
      await percent.fill(invalid);
      await percent.press("Enter");
      await expect(percent).toHaveAttribute("aria-invalid", "true");
      await expect(native).toHaveValue(before);
    }
  }
});

test("the browser interprets every accepted CSS format as the intended color", async ({
  page,
}) => {
  await page.goto("/");
  for (const { mode, values, alpha, expressions } of cases) {
    const canonical = coordinateCss(values, mode, alpha);
    const results = await page.evaluate(
      ({ canonical, expressions }) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d")!;
        const pixel = (css: string) => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = css;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data];
        };
        const expected = pixel(canonical);
        return expressions.map((expression) => ({
          expression,
          supported: CSS.supports("color", expression),
          error: Math.max(
            ...pixel(expression).map((value, i) =>
              Math.abs(value - expected[i]),
            ),
          ),
        }));
      },
      { canonical, expressions },
    );
    for (const result of results) {
      expect(result.supported, result.expression).toBe(true);
      expect(result.error, result.expression).toBeLessThanOrEqual(1);
    }
  }
});
