
import { describe, it, expect, beforeEach, vi } from "vitest";
import { Pool } from "pg";
import { DraftRepository } from "../../repositories/draftRepository";

vi.mock("pg", () => {
    const mockClient = {
        query: vi.fn(),
        connect: vi.fn(),
        release: vi.fn(),
    };
    const mockPool = {
        query: vi.fn(),
        connect: vi.fn(() => mockClient),
    };
    return { Pool: vi.fn(() => mockPool) };
});

describe("DraftRepository", () => {
    let pool: Pool;
    let draftRepository: DraftRepository;

    beforeEach(() => {
        pool = new Pool();
        draftRepository = new DraftRepository(pool);
        vi.clearAllMocks();
    });

    describe("saveDraft", () => {
        it("should insert a draft into the database and return the created draft", async () => {
            const userId = 1;
            const formData = { field1: "value1" };
            const templateType = "TaxForm";
            // templateType is no longer part of the DTO or saved draft

            const mockRow = {
                id: 1,
                user_id: userId,
                form_data: formData,
                last_modified: new Date(),
            };

            (pool.query as any).mockResolvedValueOnce({
                rows: [mockRow],
            });

            // The DTO structure and saveDraft call are updated
            const result = await draftRepository.saveDraft(userId, formData);

            expect(result).toEqual({
                id: mockRow.id,
                userId: mockRow.user_id,
                formData: mockRow.form_data,
                lastModified: mockRow.last_modified,
            });

            expect(pool.query).toHaveBeenCalledWith(
                expect.stringContaining("INSERT INTO \"draft\""),
                [userId, formData] // templateType removed from query arguments
            );
        });
    });

    describe("getDraftsByUserId", () => {
        it("should return all drafts for a user ordered by last_modified DESC", async () => {
            const userId = 1;
            const mockRows = [
                {
                    id: 2,
                    user_id: userId,
                    form_data: { field: "b" },
                    last_modified: new Date("2026-01-02"),
                },
                {
                    id: 1,
                    user_id: userId,
                    form_data: { field: "a" },
                    last_modified: new Date("2026-01-01"),
                },
            ];

            (pool.query as any).mockResolvedValueOnce({
                rows: mockRows,
            });

            const result = await draftRepository.getDraftsByUserId(userId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe(2);
            expect(result[1].id).toBe(1);

            expect(pool.query).toHaveBeenCalledWith(
                expect.stringContaining("SELECT id, user_id, form_data"),
                [userId]
            );
        });

        it("should return an empty array if no drafts found", async () => {
            (pool.query as any).mockResolvedValueOnce({
                rows: [],
            });

            const result = await draftRepository.getDraftsByUserId(1);
            expect(result).toEqual([]);
        });
    });

    describe("getDraftById", () => {
        it("should return a draft when it exists", async () => {
            const draftId = 1;
            const userId = 1;
            const mockRow = {
                id: draftId,
                user_id: userId,
                form_data: {},
                last_modified: new Date(),
            };

            (pool.query as any).mockResolvedValueOnce({
                rows: [mockRow],
            });

            const result = await draftRepository.getDraftById(draftId, userId);

            expect(result).toEqual({
                id: mockRow.id,
                userId: mockRow.user_id,
                formData: mockRow.form_data,
                lastModified: mockRow.last_modified,
            });
        });

        it("should return null if draft does not exist", async () => {
            (pool.query as any).mockResolvedValueOnce({
                rows: [],
            });

            const result = await draftRepository.getDraftById(999, 1);
            expect(result).toBeNull();
        });
    });

    describe("updateDraft", () => {
        it("should update a draft and return the updated version", async () => {
            const draftId = 1;
            const userId = 1;
            const formData = { updated: true };

            const mockRow = {
                id: draftId,
                user_id: userId,
                form_data: formData,
                last_modified: new Date(),
            };

            (pool.query as any).mockResolvedValueOnce({
                rows: [mockRow],
            });

            const result = await draftRepository.updateDraft(draftId, userId, formData);

            expect(result).toEqual({
                id: mockRow.id,
                userId: mockRow.user_id,
                formData: mockRow.form_data,
                lastModified: mockRow.last_modified,
            });

            expect(pool.query).toHaveBeenCalledWith(
                expect.stringContaining("UPDATE \"draft\""),
                [formData, draftId, userId]
            );
        });
    });

    describe("deleteDraft", () => {
        it("should delete a draft and return true", async () => {
            const draftId = 1;
            const userId = 1;

            (pool.query as any).mockResolvedValueOnce({
                rowCount: 1,
            });

            const result = await draftRepository.deleteDraft(draftId, userId);

            expect(result).toBe(true);
            expect(pool.query).toHaveBeenCalledWith(
                expect.stringContaining("DELETE FROM \"draft\""),
                [draftId, userId]
            );
        });

        it("should return false if no draft was deleted", async () => {
            (pool.query as any).mockResolvedValueOnce({
                rowCount: 0,
            });

            const result = await draftRepository.deleteDraft(999, 1);
            expect(result).toBe(false);
        });
    });
});
