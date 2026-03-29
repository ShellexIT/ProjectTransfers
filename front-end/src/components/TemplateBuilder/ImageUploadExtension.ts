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
  const imageType = editor.state.schema.nodes['image'];
  if (!imageType) {
    console.error("Image node type not found in schema");
    return;
  }
  const imageNode = imageType.create({ src, alt });

  // Use a TipTap chain so focus + insertion happen in one coordinated step.
  // .command() receives the state *after* focus has restored the selection,
  // and replaceSelectionWith correctly splits a paragraph to fit a block node.
  if (insertPos !== undefined) {
    editor.chain().focus().command(({ tr }: any) => {
      tr.insert(insertPos, imageNode);
      return true;
    }).run();
  } else {
    editor.chain().focus().command(({ tr }: any) => {
      tr.replaceSelectionWith(imageNode);
      return true;
    }).run();
  }
}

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

  // Capture insertion position before the async upload (cursor may move after await)
  const insertPos = pos ?? editor.state.selection.from;

  try {
    const result = await uploadTemplateImage(file);
    const fullUrl = result.url.startsWith("http") ? result.url : result.url;
    insertImageNode(editor, fullUrl, file.name || "", insertPos);
    console.log(`Image uploaded: ${result.filename} (${result.compressionRatio} smaller)`);
  } catch (error) {
    console.error("Image upload failed:", error);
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
 */
export async function handleToolbarImageUpload(
  file: File,
  editor: any
): Promise<void> {
  return handleImageUpload(file, editor);
}
