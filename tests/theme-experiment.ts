import { expect, type Page } from "@playwright/test";

export async function openThemeExperiment(page: Page) {
  const experiment = page.locator(".theme-experiment");
  await expect(experiment).toBeAttached();
  if ((await experiment.getAttribute("open")) === null)
    await experiment.locator("summary").click();
  await expect(page.getByLabel("Preset", { exact: true })).toBeVisible();
}
