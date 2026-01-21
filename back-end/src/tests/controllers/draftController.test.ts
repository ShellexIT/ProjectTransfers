
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DraftController } from '../../controllers/draftController';

// Mock container
const mockDraftService = vi.hoisted(() => ({
    createDraft: vi.fn(),
    getUserDrafts: vi.fn(),
    getDraft: vi.fn(),
    updateDraft: vi.fn(),
    deleteDraft: vi.fn(),
}));

vi.mock('../../container', () => ({
    container: {
        draftService: mockDraftService,
    },
}));

describe('DraftController', () => {
    let draftController: DraftController;
    let mockReq: any;
    let mockRes: any;

    beforeEach(() => {
        draftController = new DraftController();
        mockReq = {
            body: {},
            params: {},
            userId: 1, // Simulated middleware injection
        };
        mockRes = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
        };
        vi.clearAllMocks();
    });

    describe('createDraft', () => {
        it('should create a draft successfully', async () => {
            mockReq.body = { formData: { foo: 'bar' }, templateType: 'test' };
            const mockDraft = { id: 1, ...mockReq.body };
            mockDraftService.createDraft.mockResolvedValue(mockDraft);

            await draftController.createDraft(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(201);
            expect(mockRes.json).toHaveBeenCalledWith({ success: true, data: mockDraft });
            expect(mockDraftService.createDraft).toHaveBeenCalledWith(1, { foo: 'bar' }, 'test');
        });

        it('should return 400 if fields are missing', async () => {
            mockReq.body = { formData: {} }; // Missing templateType

            await draftController.createDraft(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('Missing required fields') }));
        });
    });

    describe('getDrafts', () => {
        it('should return user drafts', async () => {
            const mockDrafts = [{ id: 1 }, { id: 2 }];
            mockDraftService.getUserDrafts.mockResolvedValue(mockDrafts);

            await draftController.getDrafts(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({ success: true, data: mockDrafts });
            expect(mockDraftService.getUserDrafts).toHaveBeenCalledWith(1);
        });
    });

    describe('getDraft', () => {
        it('should return a specific draft', async () => {
            mockReq.params.id = '1';
            const mockDraft = { id: 1 };
            mockDraftService.getDraft.mockResolvedValue(mockDraft);

            await draftController.getDraft(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({ success: true, data: mockDraft });
            expect(mockDraftService.getDraft).toHaveBeenCalledWith(1, 1);
        });

        it('should return 404 if draft not found', async () => {
            mockReq.params.id = '999';
            mockDraftService.getDraft.mockResolvedValue(null);

            await draftController.getDraft(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(404);
        });
    });

    describe('updateDraft', () => {
        it('should update a draft', async () => {
            mockReq.params.id = '1';
            mockReq.body = { formData: { updated: true } };
            const mockDraft = { id: 1, formData: { updated: true } };
            mockDraftService.updateDraft.mockResolvedValue(mockDraft);

            await draftController.updateDraft(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({ success: true, data: mockDraft });
            expect(mockDraftService.updateDraft).toHaveBeenCalledWith(1, 1, { updated: true });
        });
    });

    describe('deleteDraft', () => {
        it('should delete a draft', async () => {
            mockReq.params.id = '1';
            mockDraftService.deleteDraft.mockResolvedValue(true);

            await draftController.deleteDraft(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({ success: true, message: 'Draft deleted successfully' });
            expect(mockDraftService.deleteDraft).toHaveBeenCalledWith(1, 1);
        });

        it('should return 404 if draft deletion fails (not found)', async () => {
            mockReq.params.id = '999';
            mockDraftService.deleteDraft.mockResolvedValue(false);

            await draftController.deleteDraft(mockReq, mockRes);

            expect(mockRes.status).toHaveBeenCalledWith(404);
        });
    });
});
