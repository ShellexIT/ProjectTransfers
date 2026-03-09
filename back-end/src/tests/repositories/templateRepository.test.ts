import { describe, it, expect, vi, beforeEach } from "vitest";
import { TemplateRepository } from "../../repositories/templateRepository";
import type { PlaceholderField } from "../../dto/templateDTO";


const validPlaceholder: PlaceholderField = {
  key: "clientName",
  label: "Client Name",
  type: "text",
  required: true,
  defaultValue: "",
  options: [],
};

const sampleRow = {
  id: 1,
  user_id: 42,
  name: "Invoice",
  description: "Monthly invoice",
  category: "finance",
  content_json: { type: "doc" },
  placeholders: [validPlaceholder],
  is_published: false,
  created_at: new Date("2024-01-01"),
  updated_at: new Date("2024-01-02"),
};

function makePool(rows: any[] = [], errorCode?: string) {
  return {
    query: vi.fn().mockImplementation(() => {
      if (errorCode) {
        const err: any = new Error("DB error");
        err.code = errorCode;
        return Promise.reject(err);
      }
      return Promise.resolve({ rows });
    }),
  };
}

function makeSequentialPool(sequence: Array<any[] | Error>) {
  const q = vi.fn();
  for (const item of sequence) {
    if (item instanceof Error) {
      q.mockRejectedValueOnce(item);
    } else {
      q.mockResolvedValueOnce({ rows: item });
    }
  }
  return { query: q };
}

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("TemplateRepository", () => {
  let pool: ReturnType<typeof makePool>;
  let repo: TemplateRepository;

  beforeEach(() => {
    pool = makePool([sampleRow]);
    repo = new TemplateRepository(pool as any);
  });

  describe("create", () => {
    it("executes INSERT and returns mapped template", async () => {
      const template = await repo.create(
        42, "Invoice", "desc", "finance", { type: "doc" }, [validPlaceholder], false
      );
      expect(pool.query).toHaveBeenCalledOnce();
      const [sql, params] = pool.query.mock.calls[0];
      expect(sql).toMatch(/INSERT INTO/i);
      expect(params[0]).toBe(42);
      expect(params[1]).toBe("Invoice");
      expect(template.id).toBe(1);
      expect(template.userId).toBe(42);
      expect(template.name).toBe("Invoice");
      expect(template.category).toBe("finance");
      expect(template.isPublished).toBe(false);
    });

    it("trims whitespace from name", async () => {
      await repo.create(42, "  Invoice  ", null, "general", {}, [], false);
      const [, params] = pool.query.mock.calls[0];
      expect(params[1]).toBe("Invoice");
    });

    it("defaults category to 'general' when empty string passed", async () => {
      pool = makePool([{ ...sampleRow, category: "general" }]);
      repo = new TemplateRepository(pool as any);
      await repo.create(42, "Invoice", null, "", {}, [], false);
      const [, params] = pool.query.mock.calls[0];
      expect(params[3]).toBe("general");
    });

    it("serialises contentJson and placeholders to JSON strings", async () => {
      const content = { type: "doc", content: [] };
      await repo.create(42, "Invoice", null, "general", content, [validPlaceholder], false);
      const [, params] = pool.query.mock.calls[0];
      expect(params[4]).toBe(JSON.stringify(content));
      expect(params[5]).toBe(JSON.stringify([validPlaceholder]));
    });

    it("stores null when description is falsy", async () => {
      await repo.create(42, "Invoice", "", "general", {}, [], false);
      const [, params] = pool.query.mock.calls[0];
      expect(params[2]).toBeNull();
    });

    it("throws 'already exists' on unique constraint violation (23505)", async () => {
      pool = makePool([], "23505");
      repo = new TemplateRepository(pool as any);
      await expect(
        repo.create(42, "Invoice", null, "general", {}, [], false)
      ).rejects.toThrow("A template with this name already exists");
    });

    it("re-throws other DB errors unchanged", async () => {
      pool = makePool([], "42P01");
      repo = new TemplateRepository(pool as any);
      await expect(
        repo.create(42, "Invoice", null, "general", {}, [], false)
      ).rejects.toThrow("DB error");
    });
  });

  // ── findById ───────────────────────────────────────────────────────────────
  describe("findById", () => {
    it("returns mapped template when found", async () => {
      const result = await repo.findById(1, 42);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("WHERE id = $1 AND user_id = $2"),
        [1, 42]
      );
      expect(result).not.toBeNull();
      expect(result!.id).toBe(1);
    });

    it("returns null when no rows returned", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      const result = await repo.findById(999, 42);
      expect(result).toBeNull();
    });

    it("maps description to undefined when null in DB", async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ ...sampleRow, description: null }] });
      const result = await repo.findById(1, 42);
      expect(result!.description).toBeUndefined();
    });

    it("defaults category to 'general' when null in DB", async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ ...sampleRow, category: null }] });
      const result = await repo.findById(1, 42);
      expect(result!.category).toBe("general");
    });
  });

  describe("findAllByUser", () => {
    it("returns all templates for a user", async () => {
      pool.query.mockResolvedValueOnce({ rows: [sampleRow, { ...sampleRow, id: 2 }] });
      const results = await repo.findAllByUser(42);
      expect(results).toHaveLength(2);
      expect(results[0].userId).toBe(42);
    });

    it("returns empty array when user has no templates", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      const results = await repo.findAllByUser(42);
      expect(results).toEqual([]);
    });

    it("queries with the correct userId", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      await repo.findAllByUser(99);
      const [, params] = pool.query.mock.calls[0];
      expect(params).toContain(99);
    });
  });

  describe("findPublishedByUser", () => {
    it("returns only published templates", async () => {
      const publishedRow = { ...sampleRow, is_published: true };
      pool.query.mockResolvedValueOnce({ rows: [publishedRow] });
      const results = await repo.findPublishedByUser(42);
      expect(results).toHaveLength(1);
      expect(results[0].isPublished).toBe(true);
    });

    it("includes is_published filter in query", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      await repo.findPublishedByUser(42);
      const [sql] = pool.query.mock.calls[0];
      expect(sql).toMatch(/is_published\s*=\s*TRUE/i);
    });
  });

  describe("findPublishedByName", () => {
    const publishedRow = { ...sampleRow, is_published: true };

    describe("exact name match", () => {
      it("returns mapped template on exact match", async () => {
        const p = makeSequentialPool([[publishedRow]]);
        const r = new TemplateRepository(p as any);
        const result = await r.findPublishedByName(42, "Invoice");
        expect(result).not.toBeNull();
        expect(result!.name).toBe("Invoice");
        expect(result!.isPublished).toBe(true);
      });

      it("executes only one query when exact match is found", async () => {
        const p = makeSequentialPool([[publishedRow]]);
        const r = new TemplateRepository(p as any);
        await r.findPublishedByName(42, "Invoice");
        expect(p.query).toHaveBeenCalledTimes(1);
      });

      it("passes [userId, name] as params to the exact-match query", async () => {
        const p = makeSequentialPool([[publishedRow]]);
        const r = new TemplateRepository(p as any);
        await r.findPublishedByName(42, "Invoice");
        const [, params] = p.query.mock.calls[0];
        expect(params).toEqual([42, "Invoice"]);
      });

      it("filters by is_published = TRUE in exact-match SQL", async () => {
        const p = makeSequentialPool([[publishedRow]]);
        const r = new TemplateRepository(p as any);
        await r.findPublishedByName(42, "Invoice");
        const [sql] = p.query.mock.calls[0];
        expect(sql).toMatch(/is_published\s*=\s*TRUE/i);
      });

      it("maps DB row correctly (snake_case → camelCase)", async () => {
        const p = makeSequentialPool([[publishedRow]]);
        const r = new TemplateRepository(p as any);
        const result = await r.findPublishedByName(42, "Invoice");
        expect(result!.id).toBe(1);
        expect(result!.userId).toBe(42);
        expect(result!.contentJson).toEqual({ type: "doc" });
        expect(result!.isPublished).toBe(true);
        expect(result!.placeholders).toEqual([validPlaceholder]);
      });

      it("maps null description to undefined", async () => {
        const p = makeSequentialPool([[{ ...publishedRow, description: null }]]);
        const r = new TemplateRepository(p as any);
        const result = await r.findPublishedByName(42, "Invoice");
        expect(result!.description).toBeUndefined();
      });

      it("defaults category to 'general' when null in DB", async () => {
        const p = makeSequentialPool([[{ ...publishedRow, category: null }]]);
        const r = new TemplateRepository(p as any);
        const result = await r.findPublishedByName(42, "Invoice");
        expect(result!.category).toBe("general");
      });
    });

    describe("case-insensitive fallback", () => {
      it("executes a second query when exact match returns no rows", async () => {
        const p = makeSequentialPool([[], [publishedRow]]);
        const r = new TemplateRepository(p as any);
        await r.findPublishedByName(42, "invoice");
        expect(p.query).toHaveBeenCalledTimes(2);
      });

      it("returns the template from the case-insensitive query", async () => {
        const p = makeSequentialPool([[], [publishedRow]]);
        const r = new TemplateRepository(p as any);
        const result = await r.findPublishedByName(42, "invoice");
        expect(result).not.toBeNull();
        expect(result!.name).toBe("Invoice");
      });

      it("uses LOWER() in the fallback query SQL", async () => {
        const p = makeSequentialPool([[], [publishedRow]]);
        const r = new TemplateRepository(p as any);
        await r.findPublishedByName(42, "invoice");
        const [sql] = p.query.mock.calls[1];
        expect(sql).toMatch(/LOWER/i);
      });

      it("passes [userId, name] as params to the case-insensitive query", async () => {
        const p = makeSequentialPool([[], [publishedRow]]);
        const r = new TemplateRepository(p as any);
        await r.findPublishedByName(42, "invoice");
        const [, params] = p.query.mock.calls[1];
        expect(params).toEqual([42, "invoice"]);
      });

      it("filters by is_published = TRUE in fallback query SQL", async () => {
        const p = makeSequentialPool([[], [publishedRow]]);
        const r = new TemplateRepository(p as any);
        await r.findPublishedByName(42, "invoice");
        const [sql] = p.query.mock.calls[1];
        expect(sql).toMatch(/is_published\s*=\s*TRUE/i);
      });
    });

    describe("no match", () => {
      it("returns null when neither query matches", async () => {
        const p = makeSequentialPool([[], []]);
        const r = new TemplateRepository(p as any);
        const result = await r.findPublishedByName(42, "NonExistent");
        expect(result).toBeNull();
        expect(p.query).toHaveBeenCalledTimes(2);
      });

      it("returns null for a different userId even if name matches", async () => {
        const p = makeSequentialPool([[], []]);
        const r = new TemplateRepository(p as any);
        const result = await r.findPublishedByName(99, "Invoice");
        expect(result).toBeNull();
      });
    });
  });

  describe("update", () => {
    it("returns updated template", async () => {
      const updatedRow = { ...sampleRow, name: "Updated Invoice" };
      pool.query.mockResolvedValueOnce({ rows: [updatedRow] });
      const result = await repo.update(1, 42, { name: "Updated Invoice" });
      expect(result).not.toBeNull();
      expect(result!.name).toBe("Updated Invoice");
    });

    it("returns null when no rows affected", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      const result = await repo.update(999, 42, { name: "X" });
      expect(result).toBeNull();
    });

    it("skips UPDATE and calls findById when data object is empty", async () => {
      const findSpy = vi.spyOn(repo, "findById").mockResolvedValueOnce({
        id: 1, userId: 42, name: "Invoice", category: "general",
        contentJson: {}, placeholders: [], isPublished: false,
        createdAt: new Date(), updatedAt: new Date(),
      });
      await repo.update(1, 42, {});
      expect(findSpy).toHaveBeenCalledWith(1, 42);
      expect(pool.query).not.toHaveBeenCalled();
    });

    it("builds SET clause only for provided fields", async () => {
      pool.query.mockResolvedValueOnce({ rows: [sampleRow] });
      await repo.update(1, 42, { name: "New Name" });
      const [sql] = pool.query.mock.calls[0];
      expect(sql).toMatch(/name\s*=/i);
      expect(sql).not.toMatch(/description\s*=/i);
    });

    it("throws on unique constraint violation", async () => {
      pool.query.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: "23505" }));
      await expect(repo.update(1, 42, { name: "Duplicate" })).rejects.toThrow(
        "A template with this name already exists"
      );
    });

    it("serialises contentJson when provided", async () => {
      pool.query.mockResolvedValueOnce({ rows: [sampleRow] });
      const content = { type: "doc" };
      await repo.update(1, 42, { contentJson: content });
      const [, params] = pool.query.mock.calls[0];
      expect(params).toContain(JSON.stringify(content));
    });
  });

  describe("delete", () => {
    it("executes DELETE and returns deleted template", async () => {
      const result = await repo.delete(1, 42);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("DELETE FROM"),
        [1, 42]
      );
      expect(result).not.toBeNull();
      expect(result!.id).toBe(1);
    });

    it("returns null when template not found", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      const result = await repo.delete(999, 42);
      expect(result).toBeNull();
    });
  });

  describe("duplicate", () => {
    it("finds original, then creates copy with new name and isPublished=false", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [sampleRow] }) // findById
        .mockResolvedValueOnce({ rows: [{ ...sampleRow, id: 2, name: "Invoice Copy", is_published: false }] }); // create
      const result = await repo.duplicate(1, 42, "Invoice Copy");
      expect(result.name).toBe("Invoice Copy");
      expect(result.isPublished).toBe(false);
    });

    it("throws when original not found", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      await expect(repo.duplicate(999, 42, "Copy")).rejects.toThrow("Template not found");
    });
  });

  describe("getStats", () => {
    it("returns integer stats", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ total: "5", published: "3", draft: "2" }],
      });
      const stats = await repo.getStats(42);
      expect(stats).toEqual({ total: 5, published: 3, draft: 2 });
      expect(typeof stats.total).toBe("number");
    });

    it("queries with the correct userId", async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ total: "0", published: "0", draft: "0" }] });
      await repo.getStats(99);
      const [, params] = pool.query.mock.calls[0];
      expect(params).toContain(99);
    });
  });
});