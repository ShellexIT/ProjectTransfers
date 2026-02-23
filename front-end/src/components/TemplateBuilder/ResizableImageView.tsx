// components/TemplateBuilder/ResizableImageView.tsx
//
// Custom node view that renders images with:
// 1. Drag handles on corners/edges for resizing
// 2. Click-to-select with a floating toolbar (alignment + size presets)
// 3. Left / Center / Right alignment controls

import { useCallback, useRef, useState } from "react";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { Trash2, AlignLeft, AlignCenter, AlignRight } from "lucide-react";

export default function ResizableImageView({ node, updateAttributes, selected, deleteNode }: NodeViewProps) {
  const { src, alt, width, alignment } = node.attrs;
  const containerRef = useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [currentWidth, setCurrentWidth] = useState<number>(width || 0);
  const naturalWidth = useRef<number>(0);
  const naturalHeight = useRef<number>(0);

  // Load natural dimensions on mount
  // eslint-disable-next-line no-undef
  const handleLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    naturalWidth.current = img.naturalWidth;
    naturalHeight.current = img.naturalHeight;
    if (!width) {
      const containerWidth = containerRef.current?.parentElement?.clientWidth || 750;
      const initial = Math.min(img.naturalWidth, containerWidth - 64);
      setCurrentWidth(initial);
      updateAttributes({ width: initial, height: Math.round(initial * (img.naturalHeight / img.naturalWidth)) });
    } else {
      setCurrentWidth(width);
    }
  }, [width, updateAttributes]);

  // Drag-to-resize
  // eslint-disable-next-line no-undef
  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);

    const startX = e.clientX;
    const startWidth = currentWidth || naturalWidth.current || 300;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const newWidth = Math.max(50, Math.min(startWidth + delta, 1200));
      const ratio = naturalHeight.current / naturalWidth.current || 0.75;
      setCurrentWidth(newWidth);
      updateAttributes({ width: Math.round(newWidth), height: Math.round(newWidth * ratio) });
    };

    const onMouseUp = () => {
      setIsResizing(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [currentWidth, updateAttributes]);

  // Size presets
  const applyPreset = useCallback((percent: number) => {
    const maxWidth = containerRef.current?.parentElement?.clientWidth || 750;
    const target = Math.round((maxWidth - 64) * (percent / 100));
    const ratio = naturalHeight.current / naturalWidth.current || 0.75;
    setCurrentWidth(target);
    updateAttributes({ width: target, height: Math.round(target * ratio) });
  }, [updateAttributes]);

  // Alignment
  const setAlignment = useCallback((align: "left" | "center" | "right") => {
    updateAttributes({ alignment: align });
  }, [updateAttributes]);

  const currentAlignment = alignment || "center";

  const imgWidth = currentWidth || width || undefined;
  const aspectRatio = naturalWidth.current && naturalHeight.current
    ? `${naturalWidth.current} / ${naturalHeight.current}`
    : undefined;

  // Map alignment to CSS
  // eslint-disable-next-line no-undef
  const alignmentStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: currentAlignment === "left" ? "flex-start" : currentAlignment === "right" ? "flex-end" : "center",
  };

  return (
    <NodeViewWrapper className="relative my-2" ref={containerRef} style={alignmentStyle}>
      <div
        className={`relative inline-block max-w-full ${selected ? "ring-2 ring-ring ring-offset-2 rounded-md" : ""}`}
        style={{ width: imgWidth ? `${imgWidth}px` : "auto" }}
      >
        <img
          src={src}
          alt={alt || ""}
          onLoad={handleLoad}
          draggable={false}
          className="block max-w-full rounded-md"
          style={{
            width: imgWidth ? `${imgWidth}px` : "auto",
            aspectRatio,
            cursor: isResizing ? "ew-resize" : "default",
          }}
        />

        {/* Resize handles — visible when selected */}
        {selected && (
          <>
            {/* Right edge handle */}
            <div
              onMouseDown={startResize}
              className="absolute top-0 right-0 w-3 h-full cursor-ew-resize group"
              title="Drag to resize"
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-primary rounded-full opacity-60 group-hover:opacity-100 transition-opacity" />
            </div>

            {/* Bottom-right corner handle */}
            <div
              onMouseDown={startResize}
              className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize"
            >
              <div className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 border-b-2 border-r-2 border-primary rounded-br-sm opacity-60 hover:opacity-100 transition-opacity" />
            </div>
          </>
        )}

        {/* Floating toolbar — visible when selected */}
        {selected && (
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-1 bg-card border border-border rounded-lg shadow-lg z-20">
            {/* Alignment controls */}
            <button
              type="button"
              onClick={() => setAlignment("left")}
              className={`p-1 rounded transition-colors ${
                currentAlignment === "left" ? "bg-primary/15 text-primary" : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
              title="Align left"
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAlignment("center")}
              className={`p-1 rounded transition-colors ${
                currentAlignment === "center" ? "bg-primary/15 text-primary" : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
              title="Align center"
            >
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAlignment("right")}
              className={`p-1 rounded transition-colors ${
                currentAlignment === "right" ? "bg-primary/15 text-primary" : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
              title="Align right"
            >
              <AlignRight className="w-3.5 h-3.5" />
            </button>

            <div className="w-px h-5 bg-border mx-0.5" />

            {/* Size presets */}
            {[25, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => applyPreset(pct)}
                className="px-2 py-0.5 text-[10px] font-medium rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                {pct}%
              </button>
            ))}

            <div className="w-px h-5 bg-border mx-0.5" />

            {/* Delete */}
            <button
              type="button"
              onClick={deleteNode}
              className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
              title="Delete image"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Width indicator during resize */}
        {isResizing && (
          <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-foreground/80 text-background text-[10px] font-mono rounded">
            {Math.round(currentWidth)}px
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}