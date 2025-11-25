import { describe, test, expect, beforeAll, afterAll, vi } from "vitest";
import pool from "../../config/db.js";
import fs from "fs";
import path from "path";

// Mock the logger to suppress console output during tests
vi.mock("../../config/logger.config.js", () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

describe("Database Migration - Azure AD Integration (update.sql)", () => {
  let testPool: any;
  let migrationApplied = false;

  beforeAll(async () => {
    // Use the existing pool mock
    testPool = pool;
    
    // Check if we're in a test environment with mocked pool
    if (process.env.NODE_ENV === 'test' && !testPool.query) {
      // Skip actual database tests if pool is mocked
      migrationApplied = false;
    }
  });

  afterAll(async () => {
    // Cleanup - in a real test, you might want to rollback
  });

  describe("Schema Validation", () => {
    test("update.sql file should exist", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      expect(fs.existsSync(sqlPath)).toBe(true);
    });

    test("update.sql should contain auth_provider column addition", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("auth_provider");
      expect(sqlContent).toContain("ALTER TABLE");
    });

    test("update.sql should contain Azure AD related columns", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("azure_ad_id");
      expect(sqlContent).toContain("display_name");
      expect(sqlContent).toContain("azure_groups");
      expect(sqlContent).toContain("role");
      expect(sqlContent).toContain("last_login_at");
    });

    test("update.sql should make password_hash nullable", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("password_hash");
      expect(sqlContent).toContain("DROP NOT NULL");
    });

    test("update.sql should add unique constraint on azure_ad_id", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("user_azure_ad_id_unique");
      expect(sqlContent).toContain("UNIQUE");
    });

    test("update.sql should add check constraint for auth_provider", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("user_auth_provider_check");
      expect(sqlContent).toContain("CHECK");
      expect(sqlContent).toContain("local");
      expect(sqlContent).toContain("azure_ad");
    });

    test("update.sql should add check constraint for auth data validation", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("user_auth_data_check");
      // Ensures local users have password_hash and azure users have azure_ad_id
    });

    test("update.sql should create indexes for performance", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("CREATE INDEX");
      expect(sqlContent).toContain("user_azure_ad_id_idx");
      expect(sqlContent).toContain("user_auth_provider_idx");
      expect(sqlContent).toContain("user_role_idx");
      expect(sqlContent).toContain("user_last_login_idx");
    });

    test("update.sql should have proper comments on columns", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("COMMENT ON COLUMN");
      expect(sqlContent).toContain("Authentication provider");
      expect(sqlContent).toContain("Azure AD Object ID");
    });

    test("update.sql should create trigger function for last_login_at", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("update_last_login_timestamp");
      expect(sqlContent).toContain("CREATE OR REPLACE FUNCTION");
      expect(sqlContent).toContain("RETURNS TRIGGER");
    });

    test("update.sql should use transaction (BEGIN/COMMIT)", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("BEGIN");
      expect(sqlContent).toContain("COMMIT");
    });

    test("update.sql should handle idempotency with IF NOT EXISTS", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("IF NOT EXISTS");
      expect(sqlContent).toContain("ADD COLUMN IF NOT EXISTS");
    });

    test("update.sql should validate data integrity before migration", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("Data integrity check");
      expect(sqlContent).toContain("RAISE EXCEPTION");
    });

    test("update.sql should perform data migration for existing users", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("UPDATE");
      expect(sqlContent).toContain("created_at");
      expect(sqlContent).toContain("display_name");
    });

    test("update.sql should remove old unique constraint on email", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("user_email_key");
      expect(sqlContent).toContain("DROP CONSTRAINT");
    });

    test("update.sql should create composite unique index on email and provider", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("user_email_provider_unique");
      expect(sqlContent).toContain("email, auth_provider");
    });

    test("update.sql should use constants for auth provider values", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("DO $$");
      expect(sqlContent).toContain("DECLARE");
      expect(sqlContent).toContain("AUTH_PROVIDER_LOCAL");
      expect(sqlContent).toContain("AUTH_PROVIDER_AZURE");
    });

    test("update.sql should set default values appropriately", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).toContain("DEFAULT");
      expect(sqlContent).toContain("NOW()");
      expect(sqlContent).toContain("'[]'::jsonb"); // Default empty array for azure_groups
    });
  });

  describe("SQL Syntax Validation", () => {
    test("update.sql should have valid SQL syntax structure", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      // Check for common SQL syntax elements
      expect(sqlContent).toMatch(/BEGIN;/);
      expect(sqlContent).toMatch(/COMMIT;/);
      expect(sqlContent).toMatch(/END \$\$/);
      
      // Ensure no obvious syntax errors
      expect(sqlContent).not.toContain("SYNTAX ERROR");
      expect(sqlContent).not.toContain("PARSE ERROR");
    });

    test("update.sql should properly close all DO blocks", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      const doCount = (sqlContent.match(/DO \$\$/g) || []).length;
      const endCount = (sqlContent.match(/END \$\$/g) || []).length;
      
      expect(doCount).toBe(endCount);
    });

    test("update.sql should have balanced parentheses", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      const openParens = (sqlContent.match(/\(/g) || []).length;
      const closeParens = (sqlContent.match(/\)/g) || []).length;
      
      expect(openParens).toBe(closeParens);
    });
  });

  describe("Migration Safety", () => {
    test("update.sql should not drop any tables", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).not.toMatch(/DROP TABLE/i);
    });

    test("update.sql should not truncate any tables", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      expect(sqlContent).not.toMatch(/TRUNCATE TABLE/i);
    });

    test("update.sql should preserve existing data", () => {
      const sqlPath = path.join(__dirname, "../../db/update.sql");
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      
      // Should not delete data
      expect(sqlContent).not.toMatch(/DELETE FROM.*user/i);
      
      // Should only UPDATE to migrate data, not remove it
      const updates = sqlContent.match(/UPDATE\s+"user"/gi) || [];
      expect(updates.length).toBeGreaterThan(0);
    });
  });
});
