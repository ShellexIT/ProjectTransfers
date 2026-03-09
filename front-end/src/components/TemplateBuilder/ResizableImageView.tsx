// components/TemplateBuilder/ResizableImageView.tsx
//
// Fixes applied:
// 1. Floating toolbar flips below the image when it would be hidden under the main toolbar
// 2. Independent width/height resize:
//    - Right edge handle   → width only
//    - Bottom center handle → height only
//    - Bottom-right corner  → free resize (both axes), or proportional when lock is ON
// 3. Aspect-ratio lock toggle button in the floating toolbar (defaults to locked)

import React, { useCallback, useRef, useState, useEffect } from "react";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { Trash2, AlignLeft, AlignCenter, AlignRight, Lock, Unlock } from "lucide-react";

export default function ResizableImageView({ node, updateAttributes, selected, deleteNode }: NodeViewProps) {
  const { src, alt, width, height, alignment } = node.attrs;
  const containerRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeInfo, setResizeInfo] = useState<{ w: number; h: number } | null>(null);
  const [currentWidth, setCurrentWidth] = useState<number>(width || 0);
  const [currentHeight, setCurrentHeight] = useState<number>(height || 0);
  const [lockAspect, setLockAspect] = useState(true);
  // Fix 1: true = render toolbar below the image (near viewport top or inside header zone)
  const [toolbarBelow, setToolbarBelow] = useState(false);
  const naturalWidth = useRef<number>(0);
  const naturalHeight = useRef<number>(0);

  // ── Fix 1: Check position relative to the sticky main toolbar (≈52px tall) ──
  useEffect(() => {
    if (!selected || !containerRef.current) return;
    const MAIN_TOOLBAR_HEIGHT = 56;
    const rect = containerRef.current.getBoundingClientRect();
    setToolbarBelow(rect.top - 44 < MAIN_TOOLBAR_HEIGHT);
  }, [selected]);

  // Load natural dimensions on first paint
  const handleLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    naturalWidth.current = img.naturalWidth;
    naturalHeight.current = img.naturalHeight;
    if (!width) {
      const containerWidth = containerRef.current?.parentElement?.clientWidth || 750;
      const initial = Math.min(img.naturalWidth, containerWidth - 64);
      const initH = Math.round(initial * (img.naturalHeight / img.naturalWidth));
      setCurrentWidth(initial);
      setCurrentHeight(initH);
      updateAttributes({ width: initial, height: initH });
    } else {
      setCurrentWidth(width);
      setCurrentHeight(height || Math.round(width * (img.naturalHeight / img.naturalWidth)));
    }
  }, [width, height, updateAttributes]);

  const getAspectRatio = useCallback(() => {
    if (naturalHeight.current && naturalWidth.current) return naturalHeight.current / naturalWidth.current;
    if (currentWidth && currentHeight) return currentHeight / currentWidth;
    return 0.75;
  }, [currentWidth, currentHeight]);

  // ── Fix 2a: Right-edge drag → width only (locks height unless aspect is locked) ──
  const startWidthResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    setIsResizing(true);
    const startX = e.clientX;
    const startW = currentWidth || naturalWidth.current || 300;
    const aspect = getAspectRatio();

    const onMove = (ev: MouseEvent) => {
      const newW = Math.max(50, Math.min(startW + (ev.clientX - startX), 1200));
      const newH = lockAspect ? Math.round(newW * aspect) : currentHeight;
      setCurrentWidth(newW);
      if (lockAspect) setCurrentHeight(newH);
      setResizeInfo({ w: Math.round(newW), h: newH });
      updateAttributes({ width: Math.round(newW), height: newH });
    };
    const onUp = () => {
      setIsResizing(false); setResizeInfo(null);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [currentWidth, currentHeight, lockAspect, getAspectRatio, updateAttributes]);

  // ── Fix 2b: Bottom-center drag → height only ──
  const startHeightResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    setIsResizing(true);
    const startY = e.clientY;
    const startH = currentHeight || Math.round((currentWidth || 300) * getAspectRatio());

    const onMove = (ev: MouseEvent) => {
      const newH = Math.max(30, Math.min(startH + (ev.clientY - startY), 2000));
      setCurrentHeight(newH);
      setResizeInfo({ w: currentWidth, h: Math.round(newH) });
      updateAttributes({ height: Math.round(newH) });
    };
    const onUp = () => {
      setIsResizing(false); setResizeInfo(null);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [currentWidth, currentHeight, getAspectRatio, updateAttributes]);

  // ── Fix 2c: Bottom-right corner → free (or locked) both axes ──
  const startCornerResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    setIsResizing(true);
    const startX = e.clientX; const startY = e.clientY;
    const startW = currentWidth || naturalWidth.current || 300;
    const startH = currentHeight || Math.round(startW * getAspectRatio());
    const aspect = getAspectRatio();

    const onMove = (ev: MouseEvent) => {
      const newW = Math.max(50, Math.min(startW + (ev.clientX - startX), 1200));
      const newH = lockAspect
        ? Math.round(newW * aspect)
        : Math.max(30, Math.min(startH + (ev.clientY - startY), 2000));
      setCurrentWidth(newW); setCurrentHeight(newH);
      setResizeInfo({ w: Math.round(newW), h: Math.round(newH) });
      updateAttributes({ width: Math.round(newW), height: Math.round(newH) });
    };
    const onUp = () => {
      setIsResizing(false); setResizeInfo(null);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [currentWidth, currentHeight, lockAspect, getAspectRatio, updateAttributes]);

  // Size presets — % of container width, always maintains aspect
  const applyPreset = useCallback((percent: number) => {
    const maxWidth = containerRef.current?.parentElement?.clientWidth || 750;
    const target = Math.round((maxWidth - 64) * (percent / 100));
    const newH = Math.round(target * getAspectRatio());
    setCurrentWidth(target); setCurrentHeight(newH);
    updateAttributes({ width: target, height: newH });
  }, [getAspectRatio, updateAttributes]);

  const setAlignment = useCallback((align: "left" | "center" | "right") => {
    updateAttributes({ alignment: align });
  }, [updateAttributes]);

  const currentAlignment = alignment || "center";
  const imgWidth = currentWidth || width || undefined;
  const imgHeight = currentHeight || height || undefined;

  const alignmentStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: currentAlignment === "left" ? "flex-start" : currentAlignment === "right" ? "flex-end" : "center",
  };

  // Fix 1: toolbar appears above by default, below when image is near the top of viewport
  const toolbarPositionClass = toolbarBelow ? "top-full mt-2" : "-top-10";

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
            height: imgHeight ? `${imgHeight}px` : "auto",
            cursor: isResizing ? "crosshair" : "default",
          }}
        />

        {/* ── Resize handles ── */}
        {selected && (
          <>
            {/* Right edge — width only */}
            <div
              onMouseDown={startWidthResize}
              className="absolute top-0 right-0 w-3 h-full cursor-ew-resize group"
              title="Drag to resize width"
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-primary rounded-full opacity-60 group-hover:opacity-100 transition-opacity" />
            </div>

            {/* Bottom center — height only */}
            <div
              onMouseDown={startHeightResize}
              className="absolute bottom-0 left-0 right-0 h-3 cursor-ns-resize group flex justify-center items-end"
              title="Drag to resize height"
            >
              <div className="w-8 h-1.5 bg-primary rounded-full opacity-60 group-hover:opacity-100 transition-opacity mb-0.5" />
            </div>

            {/* Bottom-right corner — free or aspect-locked */}
            <div
              onMouseDown={startCornerResize}
              className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize z-10"
              title={lockAspect ? "Drag corner (proportional)" : "Drag corner (free)"}
            >
              <div className="absolute bottom-0.5 right-0.5 w-3 h-3 border-b-2 border-r-2 border-primary rounded-br-sm opacity-70 hover:opacity-100 transition-opacity" />
            </div>
          </>
        )}

        {/* ── Floating toolbar — Fix 1: flips below when near top ── */}
        {selected && (
          <div
            ref={toolbarRef}
            className={`absolute left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-1 bg-card border border-border rounded-lg shadow-lg z-20 whitespace-nowrap ${toolbarPositionClass}`}
          >
            {/* Alignment */}
            <button type="button" onClick={() => setAlignment("left")}
              className={`p-1 rounded transition-colors ${currentAlignment === "left" ? "bg-primary/15 text-primary" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
              title="Align left"><AlignLeft className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => setAlignment("center")}
              className={`p-1 rounded transition-colors ${currentAlignment === "center" ? "bg-primary/15 text-primary" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
              title="Align center"><AlignCenter className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => setAlignment("right")}
              className={`p-1 rounded transition-colors ${currentAlignment === "right" ? "bg-primary/15 text-primary" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
              title="Align right"><AlignRight className="w-3.5 h-3.5" /></button>

            <div className="w-px h-5 bg-border mx-0.5" />

            {/* Size presets */}
            {[25, 50, 75, 100].map((pct) => (
              <button key={pct} type="button" onClick={() => applyPreset(pct)}
                className="px-2 py-0.5 text-[10px] font-medium rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                {pct}%
              </button>
            ))}

            <div className="w-px h-5 bg-border mx-0.5" />

            {/* Fix 2: Aspect-ratio lock */}
            <button type="button" onClick={() => setLockAspect(v => !v)}
              className={`p-1 rounded transition-colors ${lockAspect ? "bg-primary/15 text-primary" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
              title={lockAspect ? "Locked — click to resize freely" : "Unlocked — click to lock aspect ratio"}>
              {lockAspect ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>

            <div className="w-px h-5 bg-border mx-0.5" />

            {/* Delete */}
            <button type="button" onClick={deleteNode}
              className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
              title="Delete image"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {/* Dimension readout while resizing */}
        {isResizing && resizeInfo && (
          <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-foreground/80 text-background text-[10px] font-mono rounded pointer-events-none">
            {resizeInfo.w} × {resizeInfo.h}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}