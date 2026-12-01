import { test, expect } from "@playwright/test";
import { openThemeExperiment } from "./theme-experiment";

test("theme generation is collapsed by default and the original palette stays independent", async ({
  page,
}) => {
  await page.goto("/#color=.8,.1,170,1&pickers=OKHCL");
  const experiment = page.locator(".theme-experiment");
  await expect(experiment.locator("summary")).toContainText("wasn't happy");
  await expect(experiment).not.toHaveAttribute("open");
  await expect(page.getByLabel("Preset", { exact: true })).toHaveCount(0);
  await expect(page.locator("iframe")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Create palette", exact: true })
    .click();
  const original = page.getByRole("region", { name: "Palette", exact: true });
  await expect(
    original
      .getByRole("list", { name: "Palette colors", exact: true })
      .getByRole("listitem"),
  ).toHaveCount(5);
  await expect(page.getByLabel("Harmonization", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Apply palette to preset", exact: true }),
  ).toHaveCount(0);
  const colors = await original.locator(".palette-hex").allTextContents();
  const summary = experiment.locator("summary");
  await summary.focus();
  await summary.press("Enter");
  const theme = page.getByRole("region", {
    name: "Theme palette",
    exact: true,
  });
  await expect(theme).toBeVisible();
  await expect(page.getByLabel("Preset", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Components", exact: true }),
  ).toBeVisible();
  await expect(
    original.getByLabel("Harmonization", { exact: true }),
  ).toHaveCount(0);
  await expect(
    theme.getByLabel("Harmonization", { exact: true }),
  ).toBeVisible();
  await expect(theme.locator(".theme-token-handle")).toHaveCount(10);
  await theme
    .getByRole("slider", { name: "Palette chroma", exact: true })
    .fill("0.2");
  expect(await original.locator(".palette-hex").allTextContents()).toEqual(
    colors,
  );
  await original.getByLabel("Palette subdivisions", { exact: true }).fill("8");
  await expect(
    theme.getByLabel("Theme palette subdivisions", { exact: true }),
  ).toHaveValue("8");
  await theme
    .getByLabel("Theme palette interpolation", { exact: true })
    .selectOption("HSL");
  await expect(
    original.getByLabel("Palette interpolation", { exact: true }),
  ).toHaveValue("HSL");
  await theme
    .getByRole("button", { name: "Add theme middle color", exact: true })
    .click();
  await expect(
    original.getByRole("button", { name: "Middle", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await summary.focus();
  await summary.press("Space");
  await expect(experiment).not.toHaveAttribute("open");
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(original).toBeVisible();
  await expect(
    original.getByLabel("Palette subdivisions", { exact: true }),
  ).toHaveValue("8");
  await openThemeExperiment(page);
  await expect(
    theme.getByLabel("Theme palette interpolation", { exact: true }),
  ).toHaveValue("HSL");
});

test("the experiment and original palette fit narrow and wide screens", async ({
  page,
}) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      "/#color=.8,.1,170,1&pickers=OKHCL&palette=1&start=.8,.1,170,1&end=.2,.1,280,1&steps=12&interpolation=OKHCL&mode=contrast&chroma=1",
    );
    await expect(
      page.getByRole("region", { name: "Palette", exact: true }),
    ).toBeVisible();
    await openThemeExperiment(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await page
        .locator(".theme-experiment,.palette-panel,.palette-strip")
        .evaluateAll((elements) =>
          elements
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.className),
        ),
    ).toEqual([]);
  }
});

test("the experiment follows OKHCL on desktop and follows the picker section on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1000 });
  await page.goto("/#color=.8,.1,170,1&pickers=RGB,HSL,HCL,OKHCL");
  await expect(
    page.getByRole("heading", { name: "Color pickers", exact: true }),
  ).toBeVisible();
  const last = (await page
    .getByRole("region", { name: "Color picker OKHCL 4", exact: true })
    .boundingBox())!;
  const experiment = page.locator(".theme-experiment");
  expect((await experiment.boundingBox())!.x).toBeGreaterThanOrEqual(
    last.x + last.width,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const pickers = (await page.locator(".left-column").boundingBox())!;
  expect((await experiment.boundingBox())!.y).toBeGreaterThanOrEqual(
    pickers.y + pickers.height,
  );
});
