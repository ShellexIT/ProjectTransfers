// components/TemplateBuilder/PlaceholderExtension.ts
//
// Custom TipTap Node extension that renders placeholder fields as inline chips.
// When exported to JSON, these become { type: "placeholder", attrs: { key, label, fieldType, ... } }
// which the backend converts to ${key} in the generated .docx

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
  atom: true, // Cannot be edited directly — treated as a single unit

  addAttributes() {
    return {
      key: { default: "" },
      label: { default: "" },
      fieldType: { default: "text" },
      required: { default: true },
      defaultValue: { default: "" },
      options: { default: [] },
      helpText: { default: "" },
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
          return commands.insertContent({
            type: this.name,
            attrs,
          });
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(PlaceholderNodeView);
  },
});

export default PlaceholderExtension;