// controllers/templateController.ts
import { Request, Response } from "express";
import { container } from "../container";

export class TemplateController {
  public async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const { name, description, category, contentJson, placeholders, isPublished } = req.body;

      const template = await container.templateService.createTemplate(userId, {
        name,
        description,
        category,
        contentJson,
        placeholders: placeholders || [],
        isPublished,
      });

      res.status(201).json({ message: "Template created successfully", template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async getAll(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const templates = await container.templateService.getUserTemplates(userId);
      res.status(200).json({ templates });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  }

  public async getById(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const templateId = Number.parseInt(req.params.id, 10);

      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      if (Number.isNaN(templateId)) {
        res.status(400).json({ error: "Invalid template ID" });
        return;
      }

      const template = await container.templateService.getTemplate(templateId, userId);
      if (!template) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      res.status(200).json({ template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  }

  public async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const templateId = Number.parseInt(req.params.id, 10);

      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      if (Number.isNaN(templateId)) {
        res.status(400).json({ error: "Invalid template ID" });
        return;
      }

      const { name, description, category, contentJson, placeholders, isPublished } = req.body;

      const template = await container.templateService.updateTemplate(templateId, userId, {
        name,
        description,
        category,
        contentJson,
        placeholders,
        isPublished,
      });

      if (!template) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      res.status(200).json({ message: "Template updated successfully", template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async delete(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const templateId = Number.parseInt(req.params.id, 10);

      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      if (Number.isNaN(templateId)) {
        res.status(400).json({ error: "Invalid template ID" });
        return;
      }

      const template = await container.templateService.deleteTemplate(templateId, userId);
      if (!template) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      res.status(200).json({ message: "Template deleted successfully", template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  }

  public async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const templateId = Number.parseInt(req.params.id, 10);

      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      if (Number.isNaN(templateId)) {
        res.status(400).json({ error: "Invalid template ID" });
        return;
      }

      const { name } = req.body;
      const template = await container.templateService.duplicateTemplate(templateId, userId, name);

      res.status(201).json({ message: "Template duplicated successfully", template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async publish(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const templateId = Number.parseInt(req.params.id, 10);

      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      if (Number.isNaN(templateId)) {
        res.status(400).json({ error: "Invalid template ID" });
        return;
      }

      const template = await container.templateService.publishTemplate(templateId, userId);
      if (!template) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      res.status(200).json({ message: "Template published successfully", template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async unpublish(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const templateId = Number.parseInt(req.params.id, 10);

      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      if (Number.isNaN(templateId)) {
        res.status(400).json({ error: "Invalid template ID" });
        return;
      }

      const template = await container.templateService.unpublishTemplate(templateId, userId);
      if (!template) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      res.status(200).json({ message: "Template unpublished successfully", template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async export(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const templateId = Number.parseInt(req.params.id, 10);

      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      if (Number.isNaN(templateId)) {
        res.status(400).json({ error: "Invalid template ID" });
        return;
      }

      const { relativePath } = req.body;
      const template = await container.templateService.exportTemplate(templateId, userId, relativePath);

      if (!template) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      res.status(200).json({ message: "Template exported successfully", template });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async getStats(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const stats = await container.templateService.getTemplateStats(userId);
      res.status(200).json(stats);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  }


  public async getPlaceholdersByFilename(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const filename = decodeURIComponent(req.params.filename);
      if (!filename) {
        res.status(400).json({ error: "Filename is required" });
        return;
      }

      const placeholders = await container.templateService.getPlaceholdersByDocxFilename(
        userId,
        filename
      );

      if (placeholders) {
        res.status(200).json({
          found: true,
          isBuilderTemplate: true,
          placeholders,
        });
      } else {
        res.status(200).json({
          found: false,
          isBuilderTemplate: false,
          placeholders: [],
        });
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  }
}
