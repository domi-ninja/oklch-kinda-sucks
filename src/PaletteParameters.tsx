import { Button } from "./components/ui/button";
import { NumericInput } from "./NumericInput";
import { cssColor, type Color } from "./color";
import { paletteLabels } from "./palette";
import { pickerModeLabel } from "./pickerModes";
import {
  pickerModes,
  palettePoints,
  type Palette,
  type PaletteEndpoint,
} from "./workspaceSchema";

export type PaletteParametersProps = {
  start: Color;
  palette: Palette;
  onChange: (
    patch: Partial<Pick<Palette, "mode" | "subdivisions" | "theme">>,
  ) => void;
  onSelect: (endpoint: PaletteEndpoint) => void;
  onToggleMiddle: () => void;
  experiment?: boolean;
};

export function PaletteParameters({
  start,
  palette,
  onChange,
  onSelect,
  onToggleMiddle,
  experiment = false,
}: PaletteParametersProps) {
  return (
    <>
      <div
        className="palette-endpoints"
        role="group"
        aria-label={
          experiment ? "Edit theme palette color" : "Edit palette color"
        }
      >
        {palettePoints.map((endpoint) => {
          const pointColor = endpoint === "start" ? start : palette[endpoint];
          if (!pointColor) return null;
          return (
            <Button
              key={endpoint}
              variant="outline"
              aria-label={
                experiment
                  ? `Theme palette ${paletteLabels[endpoint]}`
                  : undefined
              }
              aria-pressed={palette.endpoint === endpoint}
              onClick={() => onSelect(endpoint)}
            >
              <span
                className="palette-choice-color"
                style={{ background: cssColor(pointColor) }}
                aria-hidden="true"
              />
              {paletteLabels[endpoint]}
            </Button>
          );
        })}
        <Button
          variant="outline"
          aria-label={
            experiment
              ? palette.middle
                ? "Remove theme middle color"
                : "Add theme middle color"
              : undefined
          }
          onClick={onToggleMiddle}
        >
          {palette.middle ? "Remove middle color" : "Add middle color"}
        </Button>
      </div>
      <div className="palette-config">
        <label>
          Subdivisions
          <span className="number">
            <NumericInput
              aria-label={
                experiment
                  ? "Theme palette subdivisions"
                  : "Palette subdivisions"
              }
              min={1}
              max={64}
              step={1}
              value={palette.subdivisions}
              onValueChange={(subdivisions) =>
                onChange({
                  subdivisions: Math.round(subdivisions),
                })
              }
            />
          </span>
        </label>
        <label>
          Interpolation
          <select
            aria-label={
              experiment
                ? "Theme palette interpolation"
                : "Palette interpolation"
            }
            value={palette.mode}
            onChange={(event) => {
              const mode = pickerModes.find(
                (mode) => mode === event.target.value,
              );
              if (mode) onChange({ mode });
            }}
          >
            {pickerModes.map((mode) => (
              <option key={mode} value={mode}>
                {pickerModeLabel(mode)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
