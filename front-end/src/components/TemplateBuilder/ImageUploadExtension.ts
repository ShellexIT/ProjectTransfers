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

function insertImageNode(editor: any, src: string, alt: string, insertPos?: number) {
  // Use TipTap's high-level insertContentAt / insertContent so it correctly
  // handles block-level image nodes (inline: false) by splitting the containing
  // paragraph — raw tr.insert() at a cursor position inside a paragraph silently
  // fails for block nodes because it violates the ProseMirror schema.
  const content = { type: "image", attrs: { src, alt } };

  if (insertPos !== undefined) {
    editor.chain().focus().insertContentAt(insertPos, content).run();
  } else {
    editor.chain().focus().insertContent(content).run();
  }
}

async function handleImageUpload(
  file: File,
  editor: any,
  pos?: number,
  onError?: (_msg: string) => void,
): Promise<void> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    onError?.(`Unsupported image type: ${file.type}`);
    return;
  }

  if (file.size > MAX_SIZE) {
    onError?.("Image is too large (max 10 MB)");
    return;
  }

  try {
    const result = await uploadTemplateImage(file);
    insertImageNode(editor, result.url, file.name || "", pos);
  } catch (error) {
    console.error("Image upload failed:", error);
    onError?.("Image upload failed — please try again");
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
          handlePaste(_, event) {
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
 * Returns an error message string on failure, null on success.
 */
export async function handleToolbarImageUpload(
  file: File,
  editor: any,
): Promise<string | null> {
  return new Promise((resolve) => {
    handleImageUpload(file, editor, undefined, (msg) => resolve(msg))
      .then(() => resolve(null));
  });
}
