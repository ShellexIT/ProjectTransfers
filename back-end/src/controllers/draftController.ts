
import { Request, Response } from 'express';
import { container } from '../container';import logger from "../config/logger.config";
export class DraftController {

    async createDraft(req: Request, res: Response) {
        try {
            const userId = (req as any).userId;

            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            if (!req.body || !req.body.formData) {
                res.status(400).json({ error: 'Missing formData' });
                return;
            }

            const { formData } = req.body;

            const draft = await container.draftService.createDraft(userId, formData);

            return res.status(201).json({
                success: true,
                data: draft
            });
        } catch (error: any) {
            logger.error('Create draft error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to create draft',
                error: error.message
            });
        }
    }

    async getDrafts(req: Request, res: Response) {
        try {
            const userId = (req as any).userId;

            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const drafts = await container.draftService.getUserDrafts(userId);

            return res.status(200).json({
                success: true,
                data: drafts
            });
        } catch (error: any) {
            logger.error('Get drafts error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve drafts',
                error: error.message
            });
        }
    }

    async getDraft(req: Request, res: Response) {
        try {
            const userId = (req as any).userId;
            const draftId = Number(req.params.id);

            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            if (isNaN(draftId)) {
                return res.status(400).json({ error: 'Invalid draft ID' });
            }

            const draft = await container.draftService.getDraft(draftId, userId);

            if (!draft) {
                return res.status(404).json({ error: 'Draft not found' });
            }

            return res.status(200).json({
                success: true,
                data: draft
            });
        } catch (error: any) {
            logger.error('Get draft error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve draft',
                error: error.message
            });
        }
    }

    async updateDraft(req: Request, res: Response) {
        try {
            const userId = (req as any).userId;
            const draftId = Number(req.params.id);
            const { formData } = req.body;

            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            if (isNaN(draftId)) {
                return res.status(400).json({ error: 'Invalid draft ID' });
            }

            if (!formData) {
                return res.status(400).json({ error: 'Missing required field: formData' });
            }

            const updatedDraft = await container.draftService.updateDraft(draftId, userId, formData);

            if (!updatedDraft) {
                return res.status(404).json({ error: 'Draft not found' });
            }

            return res.status(200).json({
                success: true,
                data: updatedDraft
            });
        } catch (error: any) {
            logger.error('Update draft error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to update draft',
                error: error.message
            });
        }
    }

    async deleteDraft(req: Request, res: Response) {
        try {
            const userId = (req as any).userId;
            const draftId = Number(req.params.id);

            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            if (isNaN(draftId)) {
                return res.status(400).json({ error: 'Invalid draft ID' });
            }

            const result = await container.draftService.deleteDraft(draftId, userId);

            if (!result) {
                return res.status(404).json({ error: 'Draft not found' });
            }

            return res.status(200).json({
                success: true,
                message: 'Draft deleted successfully'
            });
        } catch (error: any) {
            logger.error('Delete draft error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to delete draft',
                error: error.message
            });
        }
    }
}
