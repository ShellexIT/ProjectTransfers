// components/TemplateBuilder/PlaceholderExtension.ts
//
// Fix 4: Added `chipColor` attribute so users can customise the chip
// background colour per placeholder field. Falls back to the default
// fieldType colour when not set.

import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import PlaceholderNodeView from "./PlaceholderNodeView";

export interface PlaceholderAttributes {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "dropdown" | "checkbox" | "textarea";
  required: boolean;
  defaultValue: string;
  options: string[];
  helpText: string;
  chipColor: string; // Fix 4: custom chip background colour (hex / hsl / empty)
}

declare module "@tiptap/core" {
  // eslint-disable-next-line no-unused-vars
  interface Commands<ReturnType> {
    placeholder: {
      // eslint-disable-next-line no-unused-vars
      insertPlaceholder: (attrs: Partial<PlaceholderAttributes>) => ReturnType;
    };
  }
}

const PlaceholderExtension = Node.create({
  name: "placeholder",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      key: {
        default: "",
        parseHTML: (element) => element.dataset.key || "",
        renderHTML: (attributes) => ({ "data-key": attributes.key }),
      },
      label: {
        default: "",
        parseHTML: (element) => element.dataset.label || "",
        renderHTML: (attributes) => ({ "data-label": attributes.label }),
      },
      fieldType: {
        default: "text",
        parseHTML: (element) => element.dataset.fieldType || "text",
        renderHTML: (attributes) => ({ "data-field-type": attributes.fieldType }),
      },
      required: {
        default: true,
        parseHTML: (element) => {
          const val = element.dataset.required;
          if (val === undefined) return true;
          return val === "true" || val === "1";
        },
        renderHTML: (attributes) => ({ "data-required": attributes.required }),
      },
      defaultValue: {
        default: "",
        parseHTML: (element) => element.dataset.defaultValue || "",
        renderHTML: (attributes) => ({ "data-default-value": attributes.defaultValue }),
      },
      options: {
        default: [],
        parseHTML: (element) => {
          const val = element.dataset.options;
          if (!val) return [];
          try {
            return JSON.parse(val);
          } catch {
            return [];
          }
        },
        renderHTML: (attributes) => ({
          "data-options": attributes.options.length > 0 ? JSON.stringify(attributes.options) : "",
        }),
      },
      helpText: {
        default: "",
        parseHTML: (element) => element.dataset.helpText || "",
        renderHTML: (attributes) => ({ "data-help-text": attributes.helpText }),
      },
      chipColor: {
        default: "",
        parseHTML: (element) => element.dataset.chipColor || "",
        renderHTML: (attributes) => ({ "data-chip-color": attributes.chipColor }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="placeholder"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-type": "placeholder",
        "data-key": HTMLAttributes.key,
        class: "placeholder-chip",
      }),
      `\${${HTMLAttributes.key}}`,
    ];
  },

  addCommands() {
    return {
      insertPlaceholder:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent({ type: this.name, attrs });
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(PlaceholderNodeView);
  },
});

export default PlaceholderExtension;