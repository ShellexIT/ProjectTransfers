
import { describe, it, expect, beforeEach, vi } from "vitest";
import { DraftService } from "../../services/draftService";
import { DraftRepository, Draft } from "../../repositories/draftRepository";

describe("DraftService", () => {
    let draftRepository: DraftRepository;
    let draftService: DraftService;

    const mockDraft: Draft = {
        id: 1,
        userId: 1,
        formData: { foo: "bar" },
        lastModified: new Date(),
    };

    beforeEach(() => {
        draftRepository = {
            saveDraft: vi.fn(),
            getDraftsByUserId: vi.fn(),
            getDraftById: vi.fn(),
            updateDraft: vi.fn(),
            deleteDraft: vi.fn(),
        } as unknown as DraftRepository;

        draftService = new DraftService(draftRepository);
    });

    describe("createDraft", () => {
        it("should call repository.saveDraft and return the result", async () => {
            vi.mocked(draftRepository.saveDraft).mockResolvedValue(mockDraft);

            const result = await draftService.createDraft(1, { foo: "bar" });

            expect(draftRepository.saveDraft).toHaveBeenCalledWith(1, { foo: "bar" });
            expect(result).toEqual(mockDraft);
        });
    });

    describe("getUserDrafts", () => {
        it("should call repository.getDraftsByUserId and return the result", async () => {
            const mockDrafts = [mockDraft];
            vi.mocked(draftRepository.getDraftsByUserId).mockResolvedValue(mockDrafts);

            const result = await draftService.getUserDrafts(1);

            expect(draftRepository.getDraftsByUserId).toHaveBeenCalledWith(1);
            expect(result).toEqual(mockDrafts);
        });
    });

    describe("getDraft", () => {
        it("should call repository.getDraftById and return the result", async () => {
            vi.mocked(draftRepository.getDraftById).mockResolvedValue(mockDraft);

            const result = await draftService.getDraft(1, 1);

            expect(draftRepository.getDraftById).toHaveBeenCalledWith(1, 1);
            expect(result).toEqual(mockDraft);
        });

        it("should return null if repository returns null", async () => {
            vi.mocked(draftRepository.getDraftById).mockResolvedValue(null);

            const result = await draftService.getDraft(999, 1);

            expect(result).toBeNull();
        });
    });

    describe("updateDraft", () => {
        it("should call repository.updateDraft and return the result", async () => {
            vi.mocked(draftRepository.updateDraft).mockResolvedValue(mockDraft);

            const result = await draftService.updateDraft(1, 1, { updated: true });

            expect(draftRepository.updateDraft).toHaveBeenCalledWith(1, 1, { updated: true });
            expect(result).toEqual(mockDraft);
        });
    });

    describe("deleteDraft", () => {
        it("should call repository.deleteDraft and return true on success", async () => {
            vi.mocked(draftRepository.deleteDraft).mockResolvedValue(true);

            const result = await draftService.deleteDraft(1, 1);

            expect(draftRepository.deleteDraft).toHaveBeenCalledWith(1, 1);
            expect(result).toBe(true);
        });

        it("should return false if repository returns false", async () => {
            vi.mocked(draftRepository.deleteDraft).mockResolvedValue(false);

            const result = await draftService.deleteDraft(999, 1);

            expect(result).toBe(false);
        });
    });
});
