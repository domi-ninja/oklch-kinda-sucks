# OKLCH color picker and ShadCDN theme editor

Compare colors across synchronized RGB, HSL, LCH, and OKLCH pickers. Build palettes with a straight gradient or a middle control color, and inspect their brightness progression.

## Try it

[Open color.domi.ninja](https://color.domi.ninja). No installation needed

1. Edit a color with the picker, sliders, or color fields. Add pickers to compare color spaces.
2. Use Create palette to set start and end colors. Add a middle color to bend the gradient, then choose subdivisions and interpolation.
3. Copy palette exports the generated colors. Copy the address bar to share the palette and its settings.

The collapsed theme experiment contains presets, harmonization, draggable theme token bindings, light/dark component previews, and theme exports. It remains available for exploration, but the main palette generator uses only the original colors.

[Compare a blue in all four color spaces](https://color.domi.ninja/#color=0.6,0.2,260,1&pickers=RGB,HSL,HCL,OKHCL). The link opens `oklch(0.6 0.2 260)` in synchronized pickers. Change a slider in one picker to see the other representations update.

## Share or export

- Copy the address bar to share the current color or full palette and open picker modes.
- Open the theme experiment and use Share preset in the Presets panel to create a link to the current theme, including unsaved edits. Opening it adds a local preset without replacing the recipient's picker setup.
- Inside the experiment, CSS downloads the stylesheet. Export app downloads the runnable project. Follow the included README to install dependencies and start it.

Saved presets and unfinished work stay in your browser. Clearing browser storage removes them.

## Guides

- [Using the app](docs/usage.md): palettes, color formats, and exported apps.
- [Development](docs/development.md): local setup, tests, architecture, and deployment.
- [Sharing and storage](docs/sharing.md): URL and persistence rules for developers and agents.
