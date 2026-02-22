// container.ts — ADDITIONS FOR TEMPLATE BUILDER
// 
// Add these imports and initializations to your existing container.ts
// ===================================================================

// ─── ADD THESE IMPORTS ───────────────────────────────────────────────
// import { TemplateRepository } from "./repositories/templateRepository";
// import { TemplateService } from "./services/templateService";
// import { TemplateController } from "./controllers/templateController";

// ─── ADD TO REPOSITORIES SECTION ─────────────────────────────────────
// const templateRepository = new TemplateRepository(pool);

// ─── ADD TO SERVICES SECTION ─────────────────────────────────────────
// const templateService = new TemplateService(templateRepository);

// ─── ADD TO CONTROLLERS SECTION ──────────────────────────────────────
// const templateController = new TemplateController();

// ─── ADD TO CONTAINER EXPORT ─────────────────────────────────────────
// templateRepository,
// templateService,
// templateController,

// =====================================================================
// FULL UPDATED FILE BELOW (copy-paste ready)
// =====================================================================

import pool from "./config/db";
import { UserRepository } from "./repositories/userRepository";
import { SessionRepository } from "./repositories/sessionRepository";
import { EmailVerificationRepository } from "./repositories/emailVerificationRepository";
import { PasswordResetRepository } from "./repositories/passwordResetRepository";
import { AuthService } from "./services/authService";
import { AuthController } from "./controllers/authController";
import { DocumentRepository } from "./repositories/documentRepository";
import { DocumentService } from "./services/documentService";
import { DocumentController } from "./controllers/documentController";
import { ArchiveService } from "./services/archiveService";
import { ArchiveController } from "./controllers/archiveController";
import { ProjectFolderController } from "./controllers/projectFolderController";
import { TemplateFavoriteService } from "./services/templateFavoriteService";
import { TemplateFavoriteController } from "./controllers/templateFavoriteController";

import { AzureAdService } from "./services/azureAdService";
import { AzureAdController } from "./controllers/azureAdController";
import { ProfileRepository } from "./repositories/profileRepository";
import { ProjectFolderRepository } from "./repositories/projectFolderRepository";

import { DraftRepository } from "./repositories/draftRepository";
import { DraftService } from "./services/draftService";
import { DraftController } from "./controllers/draftController";
import { AdminService } from "./services/adminService";
import { AdminController } from "./controllers/adminController";

// ─── NEW: Template Builder ───────────────────────────────────────────
import { TemplateRepository } from "./repositories/templateRepository";
import { TemplateService } from "./services/templateService";
import { TemplateController } from "./controllers/templateController";

// Repositories
const userRepository = new UserRepository(pool);
const sessionRepository = new SessionRepository(pool);
const emailVerificationRepository = new EmailVerificationRepository(pool);
const passwordResetRepository = new PasswordResetRepository(pool);
const documentRepository = new DocumentRepository(pool);
const profileRepository = new ProfileRepository(pool);
const projectFolderRepository = new ProjectFolderRepository(pool);
const draftRepository = new DraftRepository(pool);
const templateRepository = new TemplateRepository(pool);  // ← NEW

// Service
const authService = new AuthService(
  userRepository,
  sessionRepository,
  emailVerificationRepository,
  passwordResetRepository
);
const documentService = new DocumentService(documentRepository);
const archiveService = new ArchiveService(documentRepository);
const templateFavoriteService = new TemplateFavoriteService(documentRepository);
const draftService = new DraftService(draftRepository);
const templateService = new TemplateService(templateRepository);  // ← NEW
const adminService = new AdminService(pool);

// Azure AD Authentication Service
let azureAdService: AzureAdService;
try {
  azureAdService = new AzureAdService(
    userRepository,
    sessionRepository
  );
  console.log('[Container] Azure AD Service initialized successfully');
} catch (error) {
  console.warn('[Container] Azure AD Service initialization failed:', error instanceof Error ? error.message : error);
  console.warn('[Container] Azure AD authentication will be unavailable');
  azureAdService = null as any;
}

// Controllers
const authController = new AuthController();
const documentController = new DocumentController();
const archiveController = new ArchiveController();
const projectFolderController = new ProjectFolderController();
const templateFavoriteController = new TemplateFavoriteController();
const draftController = new DraftController();
const templateController = new TemplateController();  // ← NEW
const adminController = new AdminController();

// Azure AD Controller
let azureAdController: AzureAdController;
if (azureAdService) {
  azureAdController = new AzureAdController(azureAdService);
  console.log('[Container] Azure AD Controller initialized successfully');
} else {
  azureAdController = {
    login: async (req: any, res: any) => {
      res.status(503).json({ error: 'Azure AD authentication is not configured' });
    },
    callback: async (req: any, res: any) => {
      res.status(503).json({ error: 'Azure AD authentication is not configured' });
    },
    logout: async (req: any, res: any) => {
      res.status(503).json({ error: 'Azure AD authentication is not configured' });
    },
    getProfile: async (req: any, res: any) => {
      res.status(503).json({ error: 'Azure AD authentication is not configured' });
    },
    getConfig: async (req: any, res: any) => {
      res.status(503).json({ error: 'Azure AD authentication is not configured' });
    },
    health: async (req: any, res: any) => {
      res.status(200).json({
        status: 'disabled',
        azureAdConfigured: false,
        message: 'Azure AD authentication is not configured'
      });
    }
  } as any;
}

// CONTAINER EXPORT
export const container = {
  // Repositories
  userRepository,
  sessionRepository,
  emailVerificationRepository,
  passwordResetRepository,

  // Services
  authService,
  authController,
  documentRepository,
  documentService,
  documentController,
  archiveService,
  archiveController,
  projectFolderRepository,
  projectFolderController,
  templateFavoriteService,
  templateFavoriteController,
  azureAdService,
  profileRepository,
  draftRepository,
  draftService,
  adminService,

  // Controllers
  draftController,
  azureAdController,

  // ─── NEW: Template Builder ─────────────────────────────────────────
  templateRepository,
  templateService,
  templateController,
  adminController,
};

// Log container initialization status
if (process.env.NODE_ENV !== 'test') {
  console.log('[Container] Dependency injection container initialized');
  console.log('[Container] Services:', {
    authService: 'initialized',
    azureAdService: azureAdService ? 'initialized' : 'disabled',
    templateFavoriteService: 'initialized',
    templateService: 'initialized',  // ← NEW
  });
}