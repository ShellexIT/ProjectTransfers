
import { DraftRepository, Draft } from "../repositories/draftRepository";

export class DraftService {
    constructor(private readonly draftRepository: DraftRepository) { }

    public async createDraft(userId: number, formData: any, templateType: string): Promise<Draft> {
        return await this.draftRepository.saveDraft(userId, formData, templateType);
    }

    public async getUserDrafts(userId: number): Promise<Draft[]> {
        return await this.draftRepository.getDraftsByUserId(userId);
    }

    public async getDraft(draftId: number, userId: number): Promise<Draft | null> {
        return await this.draftRepository.getDraftById(draftId, userId);
    }

    public async updateDraft(draftId: number, userId: number, formData: any): Promise<Draft | null> {
        return await this.draftRepository.updateDraft(draftId, userId, formData);
    }

    public async deleteDraft(draftId: number, userId: number): Promise<boolean> {
        return await this.draftRepository.deleteDraft(draftId, userId);
    }
}
