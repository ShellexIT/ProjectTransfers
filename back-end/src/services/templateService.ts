// services/templateService.ts
import { TemplateRepository } from "../repositories/templateRepository";
import type { Template } from "../repositories/templateRepository";
import type { CreateTemplateDTO, UpdateTemplateDTO, PlaceholderField } from "../dto/templateDTO";
import { validateCreateTemplateDTO } from "../dto/templateDTO";
import { generateDocxFromTipTap } from "../utils/docxGenerator";
import fs from "fs";
import path from "path";
import logger from "../config/logger.config";

// The custom templates folder inside sharedFiles
const CUSTOM_TEMPLATES_DIR = process.env.CUSTOM_TEMPLATES_PATH || "/sharedFiles/custom";

export class TemplateService {
  constructor(private readonly templateRepository: TemplateRepository) {}

  public async createTemplate(userId: number, dto: CreateTemplateDTO): Promise<Template> {
    const validation = validateCreateTemplateDTO(dto);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Extract placeholders from TipTap JSON and merge with provided metadata
    const extractedPlaceholders = this.extractPlaceholdersFromContent(dto.contentJson);
    const mergedPlaceholders = this.mergePlaceholders(extractedPlaceholders, dto.placeholders);

    const template = await this.templateRepository.create(
      userId,
      dto.name,
      dto.description || null,
      dto.category || "general",
      dto.contentJson,
      mergedPlaceholders,
      dto.isPublished ?? false
    );

    // If published, generate and save the .docx to sharedFiles/custom
    if (template.isPublished) {
      await this.generateAndSaveDocx(template);
    }

    return template;
  }

  public async getTemplate(templateId: number, userId: number): Promise<Template | null> {
    return this.templateRepository.findById(templateId, userId);
  }

  public async getUserTemplates(userId: number): Promise<Template[]> {
    return this.templateRepository.findAllByUser(userId);
  }

  public async getPublishedTemplates(userId: number): Promise<Template[]> {
    return this.templateRepository.findPublishedByUser(userId);
  }

  public async updateTemplate(
    templateId: number,
    userId: number,
    dto: UpdateTemplateDTO
  ): Promise<Template | null> {
    let placeholders = dto.placeholders;

    // If content is being updated, re-extract placeholders
    if (dto.contentJson && dto.placeholders) {
      const extracted = this.extractPlaceholdersFromContent(dto.contentJson);
      placeholders = this.mergePlaceholders(extracted, dto.placeholders);
    }

    const template = await this.templateRepository.update(templateId, userId, {
      name: dto.name,
      description: dto.description,
      category: dto.category,
      contentJson: dto.contentJson,
      placeholders,
      isPublished: dto.isPublished,
    });

    // If published (or updated while published), regenerate the .docx
    if (template && template.isPublished) {
      await this.generateAndSaveDocx(template);
    }

    // If unpublished, remove the .docx from sharedFiles/custom
    if (template && !template.isPublished) {
      this.removeDocxFile(template);
    }

    return template;
  }

  public async deleteTemplate(templateId: number, userId: number): Promise<Template | null> {
    const template = await this.templateRepository.findById(templateId, userId);
    
    if (template) {
      // Remove .docx file if it exists
      this.removeDocxFile(template);
    }

    return this.templateRepository.delete(templateId, userId);
  }

  public async duplicateTemplate(
    templateId: number,
    userId: number,
    newName?: string
  ): Promise<Template> {
    const original = await this.templateRepository.findById(templateId, userId);
    if (!original) {
      throw new Error("Template not found");
    }

    const duplicateName = newName || `${original.name} (copy)`;
    return this.templateRepository.duplicate(templateId, userId, duplicateName);
  }

  public async getTemplateStats(userId: number) {
    return this.templateRepository.getStats(userId);
  }

  /**
   * Publish a template: generate .docx and save to sharedFiles/custom
   */
  public async publishTemplate(templateId: number, userId: number): Promise<Template | null> {
    const template = await this.templateRepository.update(templateId, userId, {
      isPublished: true,
    });

    if (template) {
      await this.generateAndSaveDocx(template);
    }

    return template;
  }

  /**
   * Unpublish a template: remove .docx from sharedFiles/custom
   */
  public async unpublishTemplate(templateId: number, userId: number): Promise<Template | null> {
    const template = await this.templateRepository.update(templateId, userId, {
      isPublished: false,
    });

    if (template) {
      this.removeDocxFile(template);
    }

    return template;
  }

 
  public async getPlaceholdersByDocxFilename(
    userId: number,
    docxFilename: string
  ): Promise<PlaceholderField[] | null> {
    try {
      // Strip .docx extension to get potential template name
      const baseName = docxFilename.replace(/\.docx$/i, "");

      const possibleNames = [
        baseName,
        baseName.replace(/_/g, " "),
      ];

      for (const name of possibleNames) {
        const template = await this.templateRepository.findPublishedByName(userId, name);
        if (template && template.placeholders && template.placeholders.length > 0) {
          logger.info(`Found builder template placeholders for "${docxFilename}" → template "${template.name}" (${template.placeholders.length} fields)`);
          return template.placeholders;
        }
      }

      logger.debug(`No builder template found for "${docxFilename}" — using standard extraction`);
      return null;
    } catch (error) {
      logger.error(`Error looking up placeholders for "${docxFilename}":`, error);
      return null;
    }
  }

  /**
   * Generate .docx from template content and save to /sharedFiles/custom/
   */
  private async generateAndSaveDocx(template: Template): Promise<void> {
    try {
      // Ensure the custom directory exists
      const customDir = CUSTOM_TEMPLATES_DIR;
      if (!fs.existsSync(customDir)) {
        fs.mkdirSync(customDir, { recursive: true });
      }

      const buffer = await generateDocxFromTipTap({
        contentJson: template.contentJson,
        placeholders: template.placeholders,
        templateName: template.name,
      });

      const filename = this.sanitizeFilename(template.name) + ".docx";
      const filePath = path.join(customDir, filename);

      fs.writeFileSync(filePath, buffer);
      logger.info(`Template docx generated and saved: ${filePath}`);
    } catch (error) {
      logger.error(`Failed to generate docx for template ${template.id}:`, error);
      // Don't throw - the template is saved in DB, docx generation is a side effect
    }
  }

  /**
   * Remove .docx file from sharedFiles/custom
   */
  private removeDocxFile(template: Template): void {
    try {
      const filename = this.sanitizeFilename(template.name) + ".docx";
      const filePath = path.join(CUSTOM_TEMPLATES_DIR, filename);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.info(`Template docx removed: ${filePath}`);
      }
    } catch (error) {
      logger.error(`Failed to remove docx for template ${template.id}:`, error);
    }
  }

  /**
   * Extract placeholder keys from TipTap JSON by walking the document tree
   */
  private extractPlaceholdersFromContent(contentJson: any): PlaceholderField[] {
    const placeholders: PlaceholderField[] = [];
    const seenKeys = new Set<string>();

    const walk = (node: any) => {
      if (!node) return;

      if (node.type === "placeholder" && node.attrs) {
        const key = node.attrs.key || node.attrs.id;
        if (key && !seenKeys.has(key)) {
          seenKeys.add(key);
          placeholders.push({
            key,
            label: node.attrs.label || key,
            type: node.attrs.fieldType || "text",
            required: node.attrs.required ?? true,
            defaultValue: node.attrs.defaultValue || "",
            options: node.attrs.options || [],
            helpText: node.attrs.helpText || undefined,
          });
        }
      }

      if (Array.isArray(node.content)) {
        for (const child of node.content) {
          walk(child);
        }
      }
    };

    walk(contentJson);
    return placeholders;
  }

  /**
   * Merge extracted placeholders with user-provided metadata
   */
  private mergePlaceholders(
    extracted: PlaceholderField[],
    provided: PlaceholderField[]
  ): PlaceholderField[] {
    const providedMap = new Map(provided.map((p) => [p.key, p]));

    return extracted.map((ext) => {
      const override = providedMap.get(ext.key);
      if (override) {
        return { ...ext, ...override };
      }
      return ext;
    });
  }

  private sanitizeFilename(name: string): string {
    return name
      .replace(/[^a-zA-Z0-9\s\-_àâäéèêëïîôùûüÿçÀÂÄÉÈÊËÏÎÔÙÛÜŸÇ]/g, "")
      .replace(/\s+/g, "_")
      .substring(0, 100);
  }
}