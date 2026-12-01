import { openThemeExperiment } from "./theme-experiment";
import { test, expect } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { parseColor, cssColor, percentColor } from "../src/color";

test("percentage notation round-trips into valid CSS", () => {
  const color = { l: 0.7, c: 0.15, h: 150, a: 0.5 };
  const parsed = parseColor(percentColor(color))!;
  expect(parsed.l).toBeCloseTo(color.l, 3);
  expect(parsed.c).toBeCloseTo(color.c, 3);
  expect(parsed.h).toBeCloseTo(color.h, 1);
  expect(cssColor(parsed)).not.toMatch(/%\s*\//);
  expect(parseColor("oklch(bad)")).toBeNull();
});

test("browser sampling matches independent sRGB canvas, including alpha and out-of-gamut", async ({
  page,
}) => {
  await page.goto("/");
  await openThemeExperiment(page);
  for (const value of [
    "oklch(0.7 0.15 150)",
    "oklch(0.7 0.15 150 / 50%)",
    "oklch(1 0.4 184.41 / 88.16%)",
    "oklch(0 0.4 0 / 0%)",
  ]) {
    await page.getByLabel("OKLCH value", { exact: true }).fill(value);
    await page.getByRole("button", { name: "Apply color" }).click();
    const expected = await page.evaluate((value) => {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const ctx = c.getContext("2d", { colorSpace: "srgb" })!;
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    }, value);
    const actual = await page
      .getByRole("button", { name: "sRGB preview", exact: true })
      .locator(".swatch-color")
      .evaluate((element) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d", { colorSpace: "srgb" })!;
        context.fillStyle = getComputedStyle(element).backgroundColor;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
      });
    expect(actual).toEqual(expected);
  }
  await expect
    .poll(() =>
      page
        .locator("canvas")
        .first()
        .evaluate((c) => {
          if (!(c instanceof HTMLCanvasElement))
            throw new Error("Expected canvas");
          const ctx = c.getContext("2d")!;
          const data = ctx.getImageData(0, 0, c.width, c.height).data;
          return Array.from(data)
            .filter((_, i) => i % 4 === 3)
            .every((a) => a === 255);
        }),
    )
    .toBe(true);
  await page.getByLabel("OKLCH value", { exact: true }).fill("nope");
  await page.getByRole("button", { name: "Apply color" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
});

test("theme edits compile, presets persist, and exported app works offline", async ({
  page,
}) => {
  await page.goto("/");
  await openThemeExperiment(page);
  const frame = page.frameLocator('iframe[title="shadcn/ui light preview"]');
  await expect(frame.getByRole("button", { name: "Open project" })).toHaveCSS(
    "background-color",
    /oklch/,
  );
  await page
    .locator(".token")
    .filter({ has: page.locator(".token-name", { hasText: /^primary$/ }) })
    .click();
  await page
    .getByLabel("OKLCH value", { exact: true })
    .fill("oklch(0.6 0.2 30)");
  await page.getByRole("button", { name: "Apply color" }).click();
  await expect(frame.getByRole("button", { name: "Open project" })).toHaveCSS(
    "background-color",
    "oklch(0.6 0.2 30)",
  );
  page.once("dialog", (d) => d.accept("My palette"));
  await page.getByRole("button", { name: "Create preset" }).click();
  await page.reload();
  await openThemeExperiment(page);
  await page
    .getByLabel("Preset", { exact: true })
    .selectOption({ label: "My palette" });
  await expect(frame.getByRole("button", { name: "Open project" })).toHaveCSS(
    "background-color",
    "oklch(0.6 0.2 30)",
  );
  await page.getByRole("tab", { name: "Theme CSS", exact: true }).click();
  await page
    .getByLabel("shadcn/ui theme stylesheet")
    .fill(
      '@import "tailwindcss"; @theme { --color-primary: oklch(0.5 0.1 200); } @theme { --radius-lg: 2rem; }',
    );
  await expect(page.getByRole("button", { name: "Export app" })).toBeEnabled();
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await expect(frame.getByRole("button", { name: "Open project" })).toHaveCSS(
    "border-radius",
    "32px",
  );
  await page.clock.setFixedTime(new Date("2026-11-02T12:34:56.789Z"));
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export app" }).click();
  const downloaded = await downloading;
  expect(downloaded.suggestedFilename()).toBe(
    "my-palette-2026-11-02T12-34-56-789Z.zip",
  );
  const path = await downloaded.path();
  const { readFile } = await import("node:fs/promises");
  const files = unzipSync(await readFile(path!));
  expect(Object.keys(files)).toContain("preview/styles.css");
  expect(Object.keys(files)).toEqual(
    expect.arrayContaining([
      "src/App.tsx",
      "src/main.tsx",
      "vite.config.ts",
      "tsconfig.json",
      "components.json",
      "src/components/ui/button.tsx",
      "src/components/ui/card.tsx",
      "src/components/ui/badge.tsx",
      "src/components/ui/input.tsx",
      "src/components/ui/label.tsx",
      "src/components/ui/checkbox.tsx",
      "src/components/ui/avatar.tsx",
      "src/components/ui/progress.tsx",
      "LICENSE.shadcn.md",
    ]),
  );
  expect(strFromU8(files["src/theme.css"])).toContain("oklch(0.5 0.1 200)");
  const { mkdtemp, writeFile, mkdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join, dirname } = await import("node:path");
  const { pathToFileURL } = await import("node:url");
  const extracted = await mkdtemp(join(tmpdir(), "palette-test-"));
  for (const [name, data] of Object.entries(files)) {
    const target = join(extracted, name);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
  }
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(join(extracted, "preview/index.html")).href);
  await expect(page.getByRole("button", { name: "Open project" })).toHaveCSS(
    "background-color",
    "oklch(0.5 0.1 200)",
  );
  await page.getByLabel("Name", { exact: true }).press("Enter");
  await expect(page.getByRole("status")).toHaveText("Settings saved");
});

test("mobile layout fits and sliders work with keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openThemeExperiment(page);
  const slider = page.getByRole("slider", { name: "Hue", exact: true });
  const before = await slider.inputValue();
  await slider.focus();
  await slider.press("ArrowRight");
  expect(await slider.inputValue()).not.toBe(before);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("preset rename, save, delete and compiler recovery", async ({ page }) => {
  await page.goto("/");
  await openThemeExperiment(page);
  page.once("dialog", (dialog) => dialog.accept("Temporary"));
  await page.getByRole("button", { name: "Create preset" }).click();
  page.once("dialog", (dialog) => dialog.accept("Renamed"));
  await page.getByRole("button", { name: "Rename preset" }).click();
  await expect(
    page.getByLabel("Preset", { exact: true }).locator("option:checked"),
  ).toHaveText("Renamed");
  await page.getByRole("tab", { name: "Theme CSS", exact: true }).click();
  await page
    .getByLabel("shadcn/ui theme stylesheet")
    .fill('@import "missing.css";');
  await expect(page.getByRole("alert")).toContainText("Unsupported import");
  await expect(page.getByRole("button", { name: "Export app" })).toBeDisabled();
  await page
    .getByLabel("shadcn/ui theme stylesheet")
    .fill(
      '@import "tailwindcss"; @theme { --color-primary: oklch(0.5 0.1 200); }',
    );
  await expect(page.getByRole("button", { name: "Export app" })).toBeEnabled();
  await page.getByRole("button", { name: /^Save/ }).click();
  await page.reload();
  await openThemeExperiment(page);
  await page
    .getByLabel("Preset", { exact: true })
    .selectOption({ label: "Renamed" });
  await page.getByRole("tab", { name: "Theme CSS", exact: true }).click();
  await expect(page.getByLabel("shadcn/ui theme stylesheet")).toHaveValue(
    /oklch\(0.5 0.1 200\)/,
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete preset" }).click();
  await expect(
    page.getByLabel("Preset", { exact: true }).locator("option"),
  ).toHaveCount(4);
});

test("light and dark previews stay stacked and both export offline", async ({
  page,
}) => {
  await page.goto("/");
  await openThemeExperiment(page);
  const light = page.frameLocator('iframe[title="shadcn/ui light preview"]');
  const dark = page.frameLocator('iframe[title="shadcn/ui dark preview"]');
  await expect(light.locator("main")).toHaveCSS(
    "background-color",
    "oklch(0.985 0.002 180)",
  );
  await expect(dark.locator("main")).toHaveCSS(
    "background-color",
    "oklch(0.18 0.008 260)",
  );
  await expect(light.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(dark.locator("html")).toHaveCSS("color-scheme", "dark");
  const lightBounds = await page
    .getByTitle("shadcn/ui light preview", { exact: true })
    .boundingBox();
  const darkBounds = await page
    .getByTitle("shadcn/ui dark preview", { exact: true })
    .boundingBox();
  expect(darkBounds!.x).toBe(lightBounds!.x);
  expect(darkBounds!.y).toBeGreaterThan(lightBounds!.y + lightBounds!.height);
  await page
    .locator(".token")
    .filter({ has: page.locator(".token-name", { hasText: /^primary$/ }) })
    .click();
  await page
    .getByLabel("OKLCH value", { exact: true })
    .fill("oklch(0.6 0.2 30)");
  await page.getByRole("button", { name: "Apply color", exact: true }).click();
  for (const frame of [light, dark])
    await expect(frame.getByRole("button", { name: "Open project" })).toHaveCSS(
      "background-color",
      "oklch(0.6 0.2 30)",
    );
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export app" }).click();
  const { readFile, mkdtemp, writeFile, mkdir } =
    await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join, dirname } = await import("node:path");
  const { pathToFileURL } = await import("node:url");
  const files = unzipSync(await readFile((await (await downloading).path())!));
  const extracted = await mkdtemp(join(tmpdir(), "palette-pair-"));
  for (const [name, data] of Object.entries(files)) {
    const path = join(extracted, name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  }
  await page.context().setOffline(true);
  for (const [name, background] of [
    ["preview/index.html", "oklch(0.985 0.002 180)"],
    ["preview/dark.html", "oklch(0.18 0.008 260)"],
  ]) {
    await page.goto(pathToFileURL(join(extracted, name)).href);
    await expect(page.locator("main")).toHaveCSS(
      "background-color",
      background,
    );
    await page.getByLabel("Name", { exact: true }).press("Enter");
    await expect(page.getByRole("status")).toHaveText("Settings saved");
  }
});
