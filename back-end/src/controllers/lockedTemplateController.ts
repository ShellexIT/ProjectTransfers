import { Request, Response } from "express";
import { container } from "../container";
import type { LockedPlaceholder } from "../repositories/lockedTemplateRepository";
import logger from "../config/logger.config";

export class LockedTemplateController {
  private getUserId(req: Request, res: Response, action: string): number | null {
    const userId = (req as any).userId as number | undefined;
    if (!userId) {
      logger.warn(`Unauthorized ${action} request (no userId)`);
      res.status(401).json({ error: "Unauthorized" });
      return null;
    }
    return userId;
  }

  private getTemplateId(req: Request, res: Response, action: string): number | null {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      logger.warn(`Invalid template ID for ${action}: ${req.params.id}`);
      res.status(400).json({ error: "Invalid template ID" });
      return null;
    }
    return id;
  }

  private getUserAndTemplateId(req: Request, res: Response, action: string): { userId: number; id: number } | null {
    const userId = this.getUserId(req, res, action);
    if (!userId) {
      return null;
    }

    const id = this.getTemplateId(req, res, action);
    if (id === null) {
      return null;
    }

    return { userId, id };
  }

  private toClientTemplate(template: {
    id: number;
    name: string;
    originalFilename: string;
    placeholders: LockedPlaceholder[];
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: template.id,
      name: template.name,
      originalFilename: template.originalFilename,
      placeholders: template.placeholders,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }

  private handleError(
    res: Response,
    statusCode: number,
    logPrefix: string,
    error: unknown,
    fallbackMessage: string
  ): void {
    const message = this.getErrorMessage(error, fallbackMessage);
    logger.error(`${logPrefix}: ${message}`);
    res.status(statusCode).json({ error: message });
  }

  public async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req, res, "create");
      if (!userId) {
        return;
      }

      const file = (req as any).file as Express.Multer.File | undefined;
      const name = String(req.body.name || "");
      const placeholdersRaw = req.body.placeholders || "[]";

      if (!file) {
        logger.warn(`Unauthorized create request from user ${userId} (no file)`);
        res.status(400).json({ error: "Template file is required" });
        return;
      }

      logger.debug(`Creating locked template for user ${userId}: "${name}" from file "${file.originalname}"`);

      const placeholders = JSON.parse(placeholdersRaw) as LockedPlaceholder[];

      const template = await container.lockedTemplateService.createLockedTemplate(
        userId,
        name || file.originalname.replace(/\.docx$/i, ""),
        file.originalname,
        file.buffer,
        placeholders
      );

      logger.info(`Locked template created successfully: id=${template.id}, user=${userId}, name="${template.name}"`);
      res.status(201).json({ template });
    } catch (error: unknown) {
      this.handleError(res, 400, "Create locked template failed", error, "Error loading or creating locked template");
    }
  }

  public async getAll(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req, res, "getAll");
      if (!userId) {
        return;
      }

      logger.debug(`Fetching all locked templates for user ${userId}`);
      const templates = await container.lockedTemplateService.getLockedTemplates(userId);
      logger.info(`Retrieved ${templates.length} locked templates for user ${userId}`);
      res.status(200).json({ templates });
    } catch (error: unknown) {
      this.handleError(res, 500, "Get all locked templates failed", error, "Unknown authentication error");
    }
  }

  public async getById(req: Request, res: Response): Promise<void> {
    try {
      const context = this.getUserAndTemplateId(req, res, "getById");
      if (!context) {
        return;
      }
      const { userId, id } = context;

      logger.debug(`Fetching locked template id=${id} for user ${userId}`);
      const template = await container.lockedTemplateService.getLockedTemplate(userId, id);
      if (!template) {
        logger.warn(`Locked template not found: id=${id}, user=${userId}`);
        res.status(404).json({ error: "Template not found" });
        return;
      }

      logger.info(`Retrieved locked template: id=${id}, user=${userId}, name="${template.name}"`);
      res.status(200).json({ template: this.toClientTemplate(template) });
    } catch (error: unknown) {
      this.handleError(res, 500, "Get locked template by ID failed", error, "Unknown error");
    }
  }

  public async download(req: Request, res: Response): Promise<void> {
    try {
      const context = this.getUserAndTemplateId(req, res, "download");
      if (!context) {
        return;
      }
      const { userId, id } = context;

      logger.debug(`Downloading locked template id=${id} for user ${userId}`);
      const template = await container.lockedTemplateService.getLockedTemplate(userId, id);
      if (!template) {
        logger.warn(`Locked template not found for download: id=${id}, user=${userId}`);
        res.status(404).json({ error: "Template not found" });
        return;
      }

      logger.info(`Downloading locked template: id=${id}, user=${userId}, filename="${template.originalFilename}"`);

      const filename = template.originalFilename.toLowerCase().endsWith(".docx")
        ? template.originalFilename
        : `${template.originalFilename}.docx`;

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.status(200).send(template.templateBlob);
    } catch (error: unknown) {
      this.handleError(res, 500, "Download locked template failed", error, "Unknown error");
    }
  }

  public async updatePlaceholders(req: Request, res: Response): Promise<void> {
    try {
      const context = this.getUserAndTemplateId(req, res, "updatePlaceholders");
      if (!context) {
        return;
      }
      const { userId, id } = context;

      const placeholders = (req.body?.placeholders || []) as LockedPlaceholder[];

      logger.debug(`Updating placeholders for template id=${id}, user=${userId}: ${placeholders.length} placeholders`);
      const template = await container.lockedTemplateService.updateLockedTemplatePlaceholders(userId, id, placeholders);
      if (!template) {
        logger.warn(`Locked template not found for placeholder update: id=${id}, user=${userId}`);
        res.status(404).json({ error: "Template not found" });
        return;
      }

      logger.info(`Updated locked template placeholders: id=${id}, user=${userId}, count=${placeholders.length}`);
      res.status(200).json({ template: this.toClientTemplate(template) });
    } catch (error: unknown) {
      this.handleError(res, 400, "Update locked template placeholders failed", error, "Unknown error");
    }
  }

  public async delete(req: Request, res: Response): Promise<void> {
    try {
      const context = this.getUserAndTemplateId(req, res, "delete");
      if (!context) {
        return;
      }
      const { userId, id } = context;

      logger.debug(`Deleting locked template id=${id} for user ${userId}`);
      const deleted = await container.lockedTemplateService.deleteLockedTemplate(userId, id);
      if (!deleted) {
        logger.warn(`Locked template not found for deletion: id=${id}, user=${userId}`);
        res.status(404).json({ error: "Template not found" });
        return;
      }

      logger.info(`Deleted locked template: id=${id}, user=${userId}`);
      res.status(200).json({ message: "Locked template deleted" });
    } catch (error: unknown) {
      this.handleError(res, 500, "Delete locked template failed", error, "Unknown error");
    }
  }
}
