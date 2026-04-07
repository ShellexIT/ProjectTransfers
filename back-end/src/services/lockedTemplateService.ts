import { LockedTemplateRepository, type LockedPlaceholder } from "../repositories/lockedTemplateRepository";

export class LockedTemplateService {
  constructor(private readonly lockedTemplateRepository: LockedTemplateRepository) {}

  public async createLockedTemplate(userId: number, name: string, originalFilename: string, templateBlob: Buffer, placeholders: LockedPlaceholder[]) {
    if (!name?.trim()) {
      throw new Error("Template name is required");
    }

    if (!templateBlob || templateBlob.length === 0) {
      throw new Error("Template file is required");
    }

    return this.lockedTemplateRepository.create(userId, name, originalFilename, templateBlob, placeholders);
  }

  public async getLockedTemplates(userId: number) {
    return this.lockedTemplateRepository.findAllByUser(userId);
  }

  public async getLockedTemplate(userId: number, id: number) {
    return this.lockedTemplateRepository.findById(userId, id);
  }

  public async updateLockedTemplatePlaceholders(userId: number, id: number, placeholders: LockedPlaceholder[]) {
    return this.lockedTemplateRepository.updatePlaceholders(userId, id, placeholders);
  }

  public async deleteLockedTemplate(userId: number, id: number) {
    return this.lockedTemplateRepository.delete(userId, id);
  }
}
