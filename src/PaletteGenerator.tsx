import { useId, type CSSProperties } from "react";
import { Copy } from "lucide-react";
import { Button } from "./components/ui/button";
import {
  PaletteParameters,
  type PaletteParametersProps,
} from "./PaletteParameters";
import { PaletteRows } from "./PaletteRows";
import { checkerColors, type Color } from "./color";

export function PaletteGenerator({
  colors,
  onClose,
  onCopy,
  onEdit,
  ...parameters
}: PaletteParametersProps & {
  colors: Color[];
  onClose: () => void;
  onCopy: () => void;
  onEdit: () => void;
}) {
  const brightnessFilter = useId();
  return (
    <section
      className="panel palette-panel"
      aria-label="Palette"
      onPointerDownCapture={onEdit}
      onFocusCapture={onEdit}
    >
      <div className="panel-heading">
        <h2>Palette</h2>
        <Button variant="outline" onClick={onClose}>
          Single color
        </Button>
      </div>
      <div className="palette-controls">
        <PaletteParameters {...parameters} />
        <div
          className="palette-scales"
          style={
            {
              "--checker-dark": checkerColors.dark,
              "--checker-light": checkerColors.light,
            } as CSSProperties
          }
        >
          <svg
            width="0"
            height="0"
            aria-hidden="true"
            className="palette-filter"
          >
            <defs>
              <filter
                id={brightnessFilter}
                x="0"
                y="0"
                width="100%"
                height="100%"
              >
                {/* Linear-light sRGB weights preserve luminance after checkerboard compositing. */}
                <feColorMatrix
                  colorInterpolationFilters="linearRGB"
                  type="matrix"
                  values="0.2126 0.7152 0.0722 0 0
                          0.2126 0.7152 0.0722 0 0
                          0.2126 0.7152 0.0722 0 0
                          0      0      0      1 0"
                />
              </filter>
            </defs>
          </svg>
          <PaletteRows colors={colors} brightnessFilter={brightnessFilter} />
        </div>
        <div className="palette-actions">
          <span>{colors.length} colors</span>
          <Button variant="outline" onClick={onCopy}>
            <Copy size={15} />
            Copy palette
          </Button>
        </div>
      </div>
    </section>
  );
}
