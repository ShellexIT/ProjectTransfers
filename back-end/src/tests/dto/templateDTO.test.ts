// templateDTO.test.ts
import { describe, it, expect } from "vitest";
import { validateCreateTemplateDTO } from "../../dto/templateDTO";
import type { PlaceholderField, CreateTemplateDTO } from "../../dto/templateDTO";

const validPlaceholder: PlaceholderField = {
  key: "clientName",
  label: "Client Name",
  type: "text",
  required: true,
  defaultValue: "",
  options: [],
};

const validDTO: CreateTemplateDTO = {
  name: "Invoice Template",
  contentJson: { type: "doc", content: [] },
  placeholders: [validPlaceholder],
};

describe("validateCreateTemplateDTO", () => {
  // ── Name validation ────────────────────────────────────────────────────────
  it("passes for a valid DTO", () => {
    expect(validateCreateTemplateDTO(validDTO)).toEqual({ valid: true });
  });

  it("fails when name is missing", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, name: undefined });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/name is required/i);
  });

  it("fails when name is empty string", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, name: "   " });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/name is required/i);
  });

  it("fails when name is not a string", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, name: 123 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/name is required/i);
  });

  it("fails when name exceeds 255 characters", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, name: "a".repeat(256) });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/255 characters/i);
  });

  it("passes when name is exactly 255 characters", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, name: "a".repeat(255) });
    expect(result.valid).toBe(true);
  });

  // ── contentJson validation ─────────────────────────────────────────────────
  it("fails when contentJson is missing", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, contentJson: undefined });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/content is required/i);
  });

  it("fails when contentJson is not an object", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, contentJson: "not-an-object" });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/content is required/i);
  });

  it("passes when contentJson is an empty object", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, contentJson: {} });
    expect(result.valid).toBe(true);
  });

  // ── Placeholders array validation ──────────────────────────────────────────
  it("fails when placeholders is not an array", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: "bad" as any });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/placeholders must be an array/i);
  });

  it("passes when placeholders is an empty array", () => {
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [] });
    expect(result.valid).toBe(true);
  });

  // ── Placeholder field validation ───────────────────────────────────────────
  it("fails when a placeholder is missing key", () => {
    const bad = { ...validPlaceholder, key: "" };
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [bad] });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/must have a key/i);
  });

  it("fails when a placeholder is missing label", () => {
    const bad = { ...validPlaceholder, label: "" };
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [bad] });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/must have a label/i);
  });

  it("fails when a placeholder has an invalid type", () => {
    const bad = { ...validPlaceholder, type: "file" as any };
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [bad] });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/invalid type/i);
  });

  it.each(["text", "number", "date", "dropdown", "checkbox", "textarea"] as const)(
    "passes for valid placeholder type: %s",
    (type) => {
      const options = type === "dropdown" ? ["A", "B"] : [];
      const result = validateCreateTemplateDTO({
        ...validDTO,
        placeholders: [{ ...validPlaceholder, type, options }],
      });
      expect(result.valid).toBe(true);
    }
  );

  it("fails when dropdown has no options", () => {
    const bad: PlaceholderField = { ...validPlaceholder, type: "dropdown", options: [] };
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [bad] });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/at least one option/i);
  });

  it("passes when dropdown has options", () => {
    const ph: PlaceholderField = { ...validPlaceholder, type: "dropdown", options: ["Yes", "No"] };
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [ph] });
    expect(result.valid).toBe(true);
  });

  // ── Unique key validation ──────────────────────────────────────────────────
  it("fails when placeholder keys are duplicated", () => {
    const dup = [validPlaceholder, { ...validPlaceholder, label: "Other" }];
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: dup });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/keys must be unique/i);
  });

  it("passes when placeholder keys are unique", () => {
    const phs: PlaceholderField[] = [
      validPlaceholder,
      { ...validPlaceholder, key: "invoiceDate", label: "Invoice Date", type: "date" },
    ];
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: phs });
    expect(result.valid).toBe(true);
  });

  it("fails when key is not a string", () => {
    const bad = { ...validPlaceholder, key: 123 as any };
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [bad] });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/must have a key/i);
  });

  it("fails when label is not a string", () => {
    const bad = { ...validPlaceholder, label: true as any };
    const result = validateCreateTemplateDTO({ ...validDTO, placeholders: [bad] });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/must have a label/i);
  });
});