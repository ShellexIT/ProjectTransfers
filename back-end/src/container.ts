
import pool from "./config/db";
import { UserRepository } from "./repositories/userRepository";
import { SessionRepository } from "./repositories/sessionRepository";
import { EmailVerificationRepository } from "./repositories/emailVerificationRepository";
import { PasswordResetRepository } from "./repositories/passwordResetRepository";
import { AuthService } from "./services/authService";
import { AuthController } from "./controllers/authController";




// Repositories
const userRepository = new UserRepository(pool);
const sessionRepository = new SessionRepository(pool);
const emailVerificationRepository = new EmailVerificationRepository(pool);
const passwordResetRepository = new PasswordResetRepository(pool);

// Service
const authService = new AuthService(
  userRepository,
  sessionRepository,
  emailVerificationRepository,
  passwordResetRepository 
);

// Controller
const authController = new AuthController();

// Export them so other files can import 'container'
export const container = {
  userRepository,
  sessionRepository,
  emailVerificationRepository,
  passwordResetRepository,
  authService,
  authController
};
