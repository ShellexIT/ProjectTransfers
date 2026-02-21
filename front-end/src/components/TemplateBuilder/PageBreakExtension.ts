// components/TemplateBuilder/PageBreakExtension.ts
//
// Custom TipTap Node that renders a visual page break line in the editor.
// The backend docxGenerator converts these into real page breaks.
// Users insert them via the toolbar "Page Break" button.

import { Node, mergeAttributes } from "@tiptap/core";

declare module "@tiptap/core" {
  // Prevent linter error when the interface is only used for declaration merging
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
  interface Commands<ReturnType> {
    pageBreak: {
      insertPageBreak: () => ReturnType;
    };
  }
}

const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  parseHTML() {
    return [{ tag: 'div[data-type="page-break"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "page-break",
        class: "page-break-node",
        contenteditable: "false",
      }),
      [
        "div",
        { class: "page-break-line" },
        [
          "span",
          { class: "page-break-label" },
          "Page Break",
        ],
      ],
    ];
  },

  addCommands() {
    return {
      insertPageBreak:
        () =>
        ({ commands }) => {
          return commands.insertContent({ type: this.name });
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Enter": () => this.editor.commands.insertPageBreak(),
    };
  },
});

export default PageBreak;