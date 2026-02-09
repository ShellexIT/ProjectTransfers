// components/TemplateBuilder/ImageUploadExtension.ts
//
// Custom TipTap plugin that intercepts:
// 1. Image file drops onto the editor
// 2. Image pastes from clipboard
// 3. File input uploads from the toolbar
//
// Instead of embedding base64, it uploads to the backend,
// gets a URL back, and inserts an <img src="url"> node.

import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { uploadTemplateImage } from "../../api/templateImageApi";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
const MAX_SIZE = 10 * 1024 * 1024; // 10MB

async function handleImageUpload(
  file: File,
  editor: any,
  pos?: number
): Promise<void> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    console.warn("Unsupported image type:", file.type);
    return;
  }

  if (file.size > MAX_SIZE) {
    console.warn("Image too large:", file.size);
    return;
  }

  // Show a temporary placeholder while uploading
  const placeholderSrc = URL.createObjectURL(file);

  // Insert temporary image immediately for visual feedback
  if (pos !== undefined) {
    editor.chain().focus().insertContentAt(pos, {
      type: "image",
      attrs: { src: placeholderSrc, alt: "Uploading..." },
    }).run();
  } else {
    editor.chain().focus().setImage({ src: placeholderSrc, alt: "Uploading..." }).run();
  }

  try {
    // Upload to backend → get permanent URL
    const result = await uploadTemplateImage(file);

    // Build the full URL (relative → absolute for the editor)
    const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
    const fullUrl = result.url.startsWith("http") ? result.url : `${baseUrl}${result.url}`;

    // Replace the placeholder with the real URL
    const { doc, tr } = editor.state;
    doc.descendants((node: any, nodePos: number) => {
      if (node.type.name === "image" && node.attrs.src === placeholderSrc) {
        tr.setNodeMarkup(nodePos, undefined, {
          ...node.attrs,
          src: fullUrl,
          alt: file.name || "",
        });
        return false; // stop traversal
      }
    });

    editor.view.dispatch(tr);
    URL.revokeObjectURL(placeholderSrc);

    console.log(
      `Image uploaded: ${result.filename} (${result.compressionRatio} smaller)`
    );
  } catch (error) {
    console.error("Image upload failed:", error);

    // Remove the placeholder image on failure
    const { doc, tr } = editor.state;
    doc.descendants((node: any, nodePos: number) => {
      if (node.type.name === "image" && node.attrs.src === placeholderSrc) {
        tr.delete(nodePos, nodePos + node.nodeSize);
        return false;
      }
    });
    editor.view.dispatch(tr);
    URL.revokeObjectURL(placeholderSrc);
  }
}

export const ImageUploadExtension = Extension.create({
  name: "imageUpload",

  addProseMirrorPlugins() {
    const editor = this.editor;

    return [
      new Plugin({
        key: new PluginKey("imageUpload"),

        props: {
          // Handle image drops
          handleDrop(view, event) {
            const files = event.dataTransfer?.files;
            if (!files || files.length === 0) return false;

            const images = Array.from(files).filter((f) =>
              ALLOWED_TYPES.includes(f.type)
            );
            if (images.length === 0) return false;

            event.preventDefault();

            // Get drop position
            const pos = view.posAtCoords({
              left: event.clientX,
              top: event.clientY,
            });

            for (const image of images) {
              handleImageUpload(image, editor, pos?.pos);
            }

            return true;
          },

          // Handle image pastes
          handlePaste(view, event) {
            const items = event.clipboardData?.items;
            if (!items) return false;

            const images: File[] = [];
            for (const item of Array.from(items)) {
              if (item.kind === "file" && ALLOWED_TYPES.includes(item.type)) {
                const file = item.getAsFile();
                if (file) images.push(file);
              }
            }

            if (images.length === 0) return false;

            event.preventDefault();

            for (const image of images) {
              handleImageUpload(image, editor);
            }

            return true;
          },
        },
      }),
    ];
  },
});

/**
 * Helper for toolbar "Insert Image" button.
 * Call this from the toolbar's file input onChange handler.
 */
export async function handleToolbarImageUpload(
  file: File,
  editor: any
): Promise<void> {
  return handleImageUpload(file, editor);
}