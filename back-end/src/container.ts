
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




// Repositories
const userRepository = new UserRepository(pool);
const sessionRepository = new SessionRepository(pool);
const emailVerificationRepository = new EmailVerificationRepository(pool);
const passwordResetRepository = new PasswordResetRepository(pool);
const documentRepository = new DocumentRepository(pool);

// Service
const authService = new AuthService(
  userRepository,
  sessionRepository,
  emailVerificationRepository,
  passwordResetRepository 
);
const documentService = new DocumentService(documentRepository);

// Controller
const authController = new AuthController();
const documentController = new DocumentController();

// Export them so other files can import 'container'
export const container = {
  userRepository,
  sessionRepository,
  emailVerificationRepository,
  passwordResetRepository,
  authService,
  authController,
  documentRepository,
  documentService,
  documentController
};
