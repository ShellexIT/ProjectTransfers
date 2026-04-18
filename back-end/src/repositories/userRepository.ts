import { Pool } from "pg";
import type { RegisterDTO } from "../dto/registerDTO";

export interface User {
  id: number;
  email: string;
  username: string;
  emailVerified: boolean;
  authProvider: 'local' | 'azure_ad';
  azureAdId?: string;
  displayName?: string;
  azureGroups?: string[];
  role: string;
  lastLoginAt?: Date;
  createdAt?: Date;
}

export interface AzureAdUserData {
  azureAdId: string;
  email: string;
  username: string;
  displayName: string;
  groups: string[];
  role: string;
}

export class UserRepository {
  constructor(private readonly pool: Pool) {}

  // LOCAL AUTHENTICATION METHODS 
  
  public async createUser(
    dto: RegisterDTO,
    passwordHash: string,
    emailVerified: boolean = false
  ): Promise<User> {
    const query = `
      INSERT INTO "user" (
        email, 
        username, 
        password_hash, 
        email_verified, 
        auth_provider, 
        display_name,
        role,
        created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING id, email, username, email_verified, auth_provider, display_name, role, created_at
    `;
    const values = [
      dto.email, 
      dto.username, 
      passwordHash, 
      emailVerified,
      'local',
      dto.username, // Use username as display name for local users
      'user' // Default role for local users
    ];

    try {
      const result = await this.pool.query(query, values);
      if (result.rowCount === 0) {
        throw new Error("Failed to create user");
      }
      return this.mapRowToUser(result.rows[0]);
    } catch (error: any) {
      if (error.code === "23505") {
        if (error.detail.includes("email")) {
          throw new Error("Email already exists");
        } else if (error.detail.includes("username")) {
          throw new Error("Username already exists");
        }
      }
      throw new Error("An error occurred while creating the user");
    }
  }

  public async getUserPasswordHash(userId: number): Promise<string> {
    const query = `SELECT password_hash, auth_provider FROM "user" WHERE id = $1`;
    const result = await this.pool.query(query, [userId]);

    if (result.rowCount === 0) {
      throw new Error("Invalid user ID");
    }

    const row = result.rows[0];
    
    // Ensure password_hash exists for local users
    if (row.auth_provider === 'local' && !row.password_hash) {
      throw new Error("Password not set for local user - data integrity error");
    }

    if (row.auth_provider !== 'local') {
      throw new Error("Cannot get password hash for non-local user");
    }

    return row.password_hash;
  }

  public async findByEmail(email: string): Promise<User | null> {
    const query = `
      SELECT id, email, username, email_verified, auth_provider, azure_ad_id, 
             display_name, azure_groups, role, last_login_at, created_at
      FROM "user"
      WHERE email = $1
    `;
    const result = await this.pool.query(query, [email]);

    if (result.rowCount === 0) {
      return null;
    }

    return this.mapRowToUser(result.rows[0]);
  }

  public async setUserAsEmailVerified(userId: number): Promise<void> {
    const query = `UPDATE "user" SET email_verified = true WHERE id = $1`;
    await this.pool.query(query, [userId]);
  }

  public async updatePasswordHash(userId: number, newHash: string): Promise<void> {
    // Verify this is a local user before updating password
    const checkQuery = `SELECT auth_provider FROM "user" WHERE id = $1`;
    const checkResult = await this.pool.query(checkQuery, [userId]);
    
    if (checkResult.rowCount === 0) {
      throw new Error("User not found");
    }

    if (checkResult.rows[0].auth_provider !== 'local') {
      throw new Error("Cannot update password for non-local user");
    }

    const query = `UPDATE "user" SET password_hash = $1 WHERE id = $2`;
    await this.pool.query(query, [newHash, userId]);
  }

  public async findById(userId: number): Promise<User | null> {
    const query = `
      SELECT id, email, username, email_verified, auth_provider, azure_ad_id,
             display_name, azure_groups, role, last_login_at, created_at
      FROM "user"
      WHERE id = $1
    `;
    const result = await this.pool.query(query, [userId]);
    if (result.rowCount === 0) return null;
    return this.mapRowToUser(result.rows[0]);
  }


  public async getAllUsers(): Promise<User[]> {
    const query = `
      SELECT id, email, display_name
      FROM "user"
    `;
    const result = await this.pool.query(query);
    console.log("UserRepository.getAllUsers - fetched rows:", result.rows);
    return result.rows.map(this.mapRowToUser.bind(this));
  }

  // AZURE AD AUTHENTICATION METHODS
  
  /**
   * Find user by Azure AD Object ID
   */
  public async findByAzureAdId(azureAdId: string): Promise<User | null> {
    const query = `
      SELECT id, email, username, email_verified, auth_provider, azure_ad_id,
             display_name, azure_groups, role, last_login_at, created_at
      FROM "user"
      WHERE azure_ad_id = $1 AND auth_provider = 'azure_ad'
    `;
    const result = await this.pool.query(query, [azureAdId]);

    if (result.rowCount === 0) {
      return null;
    }

    return this.mapRowToUser(result.rows[0]);
  }

  /**
   * Create new Azure AD user (no password required)
   */
  public async createAzureAdUser(data: AzureAdUserData): Promise<User> {
    const query = `
      INSERT INTO "user" (
        azure_ad_id,
        email,
        username,
        display_name,
        azure_groups,
        role,
        auth_provider,
        email_verified,
        created_at,
        last_login_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'azure_ad', true, NOW(), NOW())
      RETURNING id, email, username, email_verified, auth_provider, azure_ad_id,
                display_name, azure_groups, role, last_login_at, created_at
    `;

    const values = [
      data.azureAdId,
      data.email,
      data.username,
      data.displayName,
      JSON.stringify(data.groups),
      data.role
    ];

    try {
      const result = await this.pool.query(query, values);
      if (result.rowCount === 0) {
        throw new Error("Failed to create Azure AD user");
      }
      return this.mapRowToUser(result.rows[0]);
    } catch (error: any) {
      if (error.code === "23505") {
        if (error.detail.includes("azure_ad_id")) {
          throw new Error("Azure AD user already exists");
        } else if (error.detail.includes("email")) {
          throw new Error("Email already exists");
        }
      }
      // Check for constraint violations
      if (error.code === "23514") {
        throw new Error("Invalid Azure AD user data - missing required fields");
      }
      throw new Error("An error occurred while creating the Azure AD user");
    }
  }

  /**
   * Update existing Azure AD user (sync profile and groups)
   */
  public async updateAzureAdUser(azureAdId: string, data: {
    email?: string;
    displayName?: string;
    groups?: string[];
    role?: string;
  }): Promise<User> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.email !== undefined) {
      updates.push(`email = $${paramCount++}`);
      values.push(data.email);
    }
    if (data.displayName !== undefined) {
      updates.push(`display_name = $${paramCount++}`);
      values.push(data.displayName);
    }
    if (data.groups !== undefined) {
      updates.push(`azure_groups = $${paramCount++}`);
      values.push(JSON.stringify(data.groups));
    }
    if (data.role !== undefined) {
      updates.push(`role = $${paramCount++}`);
      values.push(data.role);
    }

    // Always update last login
    updates.push(`last_login_at = NOW()`);
    values.push(azureAdId);

    const query = `
      UPDATE "user"
      SET ${updates.join(', ')}
      WHERE azure_ad_id = $${paramCount} AND auth_provider = 'azure_ad'
      RETURNING id, email, username, email_verified, auth_provider, azure_ad_id,
                display_name, azure_groups, role, last_login_at, created_at
    `;

    const result = await this.pool.query(query, values);

    if (result.rowCount === 0) {
      throw new Error("Azure AD user not found");
    }

    return this.mapRowToUser(result.rows[0]);
  }

  /**
   * Update last login timestamp for any user
   */
  public async updateLastLogin(userId: number): Promise<void> {
    const query = `UPDATE "user" SET last_login_at = NOW() WHERE id = $1`;
    await this.pool.query(query, [userId]);
  }



  /**
   * Find user by email and auth provider (more specific)
   */
  public async findByEmailAndProvider(
    email: string, 
    authProvider: 'local' | 'azure_ad'
  ): Promise<User | null> {
    const query = `
      SELECT id, email, username, email_verified, auth_provider, azure_ad_id,
             display_name, azure_groups, role, last_login_at, created_at
      FROM "user"
      WHERE email = $1 AND auth_provider = $2
    `;
    const result = await this.pool.query(query, [email, authProvider]);

    if (result.rowCount === 0) {
      return null;
    }

    return this.mapRowToUser(result.rows[0]);
  }

  /**
   * Check if email exists for any auth provider
   */
  public async emailExists(email: string): Promise<boolean> {
    const query = `SELECT EXISTS(SELECT 1 FROM "user" WHERE email = $1) as exists`;
    const result = await this.pool.query(query, [email]);
    return result.rows[0].exists;
  }

  /**
   * Get user statistics
   */
  public async getUserStats(): Promise<{
    total: number;
    local: number;
    azureAd: number;
    verified: number;
  }> {
    const query = `
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE auth_provider = 'local') as local,
        COUNT(*) FILTER (WHERE auth_provider = 'azure_ad') as azure_ad,
        COUNT(*) FILTER (WHERE email_verified = true) as verified
      FROM "user"
    `;
    const result = await this.pool.query(query);
    const row = result.rows[0];
    
    return {
      total: Number.parseInt(row.total, 10),
      local: Number.parseInt(row.local, 10),
      azureAd: Number.parseInt(row.azure_ad, 10),
      verified: Number.parseInt(row.verified, 10),
    };
  }

  /**
   * Map database row to User object
   */
  private mapRowToUser(row: any): User {
    return {
      id: row.id,
      email: row.email,
      username: row.username,
      emailVerified: row.email_verified,
      authProvider: row.auth_provider,
      azureAdId: row.azure_ad_id || undefined,
      displayName: row.display_name || undefined,
      azureGroups: row.azure_groups ? this.parseAzureGroups(row.azure_groups) : undefined,
      role: row.role || 'user',
      lastLoginAt: row.last_login_at || undefined,
      createdAt: row.created_at || undefined,
    };
  }

  /**
   * Parse Azure groups from database value
   */
  private parseAzureGroups(azureGroups: any): string[] {
    if (typeof azureGroups === 'string') {
      return JSON.parse(azureGroups);
    }
    return azureGroups;
  }
}
