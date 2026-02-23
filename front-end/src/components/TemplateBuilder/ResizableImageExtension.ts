// components/TemplateBuilder/ResizableImageExtension.ts
//
// Extends TipTap's Image extension to add:
// 1. Width/height attributes that persist in JSON
// 2. Alignment attribute (left, center, right) for image positioning
// 3. Custom node view with drag-to-resize handles

import Image from "@tiptap/extension-image";
import { ReactNodeViewRenderer } from "@tiptap/react";
import ResizableImageView from "./ResizableImageView";

declare module "@tiptap/core" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
  interface Commands<ReturnType> {
    resizableImage: {
      // eslint-disable-next-line no-unused-vars
      setImageAlignment: (alignment: "left" | "center" | "right") => ReturnType;
    };
  }
}

const ResizableImage = Image.extend({
  name: "image",

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => {
          const width = element.getAttribute("width") || element.style.width;
          return width ? parseInt(width, 10) : null;
        },
        renderHTML: (attributes) => {
          if (!attributes.width) return {};
          return { width: attributes.width, style: `width: ${attributes.width}px` };
        },
      },
      height: {
        default: null,
        parseHTML: (element) => {
          const height = element.getAttribute("height") || element.style.height;
          return height ? parseInt(height, 10) : null;
        },
        renderHTML: (attributes) => {
          if (!attributes.height) return {};
          return { height: attributes.height };
        },
      },
      alignment: {
        default: "center",
        parseHTML: (element) => {
          return element.getAttribute("data-alignment") || "center";
        },
        renderHTML: (attributes) => {
          return { "data-alignment": attributes.alignment || "center" };
        },
      },
    };
  },

  addCommands() {
    return {
      ...this.parent?.(),
      setImageAlignment:
        (alignment: "left" | "center" | "right") =>
        ({ tr, state }) => {
          const { selection } = state;
          const node = state.doc.nodeAt(selection.from);
          if (node?.type.name === "image") {
            tr.setNodeMarkup(selection.from, undefined, {
              ...node.attrs,
              alignment,
            });
            return true;
          }
          return false;
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});

export default ResizableImage;