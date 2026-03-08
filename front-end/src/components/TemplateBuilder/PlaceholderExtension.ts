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
      key:          { default: "" },
      label:        { default: "" },
      fieldType:    { default: "text" },
      required:     { default: true },
      defaultValue: { default: "" },
      options:      { default: [] },
      helpText:     { default: "" },
      chipColor:    { default: "" }, // Fix 4: empty = use fieldType default colour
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