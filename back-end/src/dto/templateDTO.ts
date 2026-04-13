// dto/templateDto.ts

export interface PlaceholderField {
  key: string;         // Variable name used in docx: ${key}
  label: string;       // Human-readable label for the form
  type: "text" | "number" | "date" | "dropdown" | "checkbox" | "textarea";
  required: boolean;
  defaultValue: string;
  options: string[];   // For dropdown type
  helpText?: string;
}

export interface CreateTemplateDTO {
  name: string;
  description?: string;
  category?: string;
  contentJson: object;
  placeholders: PlaceholderField[];
  isPublished?: boolean;
}

export interface UpdateTemplateDTO {
  name?: string;
  description?: string;
  category?: string;
  contentJson?: object;
  placeholders?: PlaceholderField[];
  isPublished?: boolean;
}

const MAX_TEMPLATE_NAME_LENGTH = 255;

export function validateCreateTemplateDTO(dto: any): { valid: boolean; error?: string } {
  if (!dto.name || typeof dto.name !== "string" || dto.name.trim().length === 0) {
    return { valid: false, error: "Template name is required" };
  }

  if (dto.name.trim().length > MAX_TEMPLATE_NAME_LENGTH) {
    return { valid: false, error: `Template name must be less than ${MAX_TEMPLATE_NAME_LENGTH} characters` };
  }

  if (!dto.contentJson || typeof dto.contentJson !== "object") {
    return { valid: false, error: "Editor content is required" };
  }

  if (!Array.isArray(dto.placeholders)) {
    return { valid: false, error: "Placeholders must be an array" };
  }

  const validTypes = ["text", "number", "date", "dropdown", "checkbox", "textarea"];

  for (const field of dto.placeholders) {
    if (!field.key || typeof field.key !== "string") {
      return { valid: false, error: "Each placeholder must have a key" };
    }
    if (!field.label || typeof field.label !== "string") {
      return { valid: false, error: `Placeholder "${field.key}" must have a label` };
    }
    if (!validTypes.includes(field.type)) {
      return { valid: false, error: `Placeholder "${field.key}" has invalid type: ${field.type}` };
    }
    if (field.type === "dropdown" && (!Array.isArray(field.options) || field.options.length === 0)) {
      return { valid: false, error: `Dropdown placeholder "${field.key}" must have at least one option` };
    }
  }

  const keys = dto.placeholders.map((p: PlaceholderField) => p.key);
  const uniqueKeys = new Set(keys);
  if (keys.length !== uniqueKeys.size) {
    return { valid: false, error: "Placeholder keys must be unique" };
  }

  return { valid: true };
}