import { randomBytes, randomInt } from "crypto";
import { UserRepository } from "../repositories/userRepository";
import { SessionRepository } from "../repositories/sessionRepository";
import { EmailVerificationRepository } from "../repositories/emailVerificationRepository";
import { RegisterDTO } from "../dto/registerDTO";
import { LoginDTO } from "../dto/loginDTO";
import { hashPassword, verifyPassword, verifyPasswordNotPwned } from "./passwordService";
import { verifyEmailInput } from "../utils/emailValidation";
import { PasswordResetRepository } from "../repositories/passwordResetRepository";
import { sendPasswordResetEmail, sendVerificationEmail } from "./emailService";
import logger from "../config/logger.config";


const VERIFICATION_CODE_TTL_SECONDS = 10 * 60;
const PASSWORD_RESET_TTL_SECONDS = 15 * 60;
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface UserResponse {
  id: number;
  email: string;
  username: string;
  emailVerified: boolean;
  role: string;
}

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly sessionRepo: SessionRepository,
    private readonly verificationRepo: EmailVerificationRepository,
    private readonly passwordResetRepo: PasswordResetRepository

  ) { }


  public async register(dto: RegisterDTO): Promise<UserResponse> {

    if (!verifyEmailInput(dto.email)) {
      throw new Error("Invalid email format");
    }


    const safe = await verifyPasswordNotPwned(dto.password);
    if (!safe) {
      throw new Error("Password is compromised (pwned). Please choose another.");
    }

    const passwordHash = await hashPassword(dto.password);
    const emailDeliveryEnabled = !!process.env.RESEND_API_KEY?.trim();

    const user = await this.userRepo.createUser(dto, passwordHash, !emailDeliveryEnabled);

    if (emailDeliveryEnabled) {
      const verificationCode = this.generateVerificationCode();
      const expiresAt = Math.floor(Date.now() / 1000) + VERIFICATION_CODE_TTL_SECONDS;
      await this.verificationRepo.createRequest({
        userId: user.id,
        email: user.email,
        code: verificationCode,
        expiresAt
      });
      await sendVerificationEmail(user.email, verificationCode, user.username);
    }


    return this.buildUserResponse(user);
  }


  public async login(dto: LoginDTO): Promise<{ user: UserResponse; sessionToken: string }> {
    const user = await this.userRepo.findByEmail(dto.email);
    if (!user) {
      logger.warn("Failed login attempt - User not found", { email: dto.email });
      throw new Error("User not found");
    }

    const passwordHash = await this.userRepo.getUserPasswordHash(user.id);

    const match = await verifyPassword(passwordHash, dto.password);
    if (!match) {
      logger.warn("Failed login attempt - Invalid credentials", { email: dto.email });
      throw new Error("Invalid credentials");
    }

    if (!user.emailVerified) {
      throw new Error("Email not verified");
    }

    const sessionToken = await this.createSessionForUser(user.id);

    return {
      user: this.buildUserResponse(user),
      sessionToken
    };
  }


  public async verifyEmailByCode(userId: number, code: string): Promise<void> {
    const request = await this.verificationRepo.findByUserIdAndCode(userId, code);
    if (!request) {
      throw new Error("Invalid or expired verification code");
    }

    await this.userRepo.setUserAsEmailVerified(userId);

    await this.verificationRepo.deleteRequestsByUserId(userId);
  }
  public async requestPasswordReset(email: string): Promise<void> {
    const user = await this.userRepo.findByEmail(email);
    // Silently succeed when the email is not registered to prevent user enumeration
    if (!user) {
      return;
    }


    const code = randomInt(100000, 999999).toString();
    await this.passwordResetRepo.deleteByUserId(user.id);

    const expiresAt = Math.floor(Date.now() / 1000) + PASSWORD_RESET_TTL_SECONDS;
    await this.passwordResetRepo.createRequest({
      userId: user.id,
      email: user.email,
      code,
      expiresAt
    });

    await sendPasswordResetEmail(email, code, user.username);

  }

  public async resetPassword(code: string, newPassword: string): Promise<void> {

    const request = await this.passwordResetRepo.findByCode(code);
    if (!request) {
      throw new Error("Invalid or expired reset code");
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (request.expiresAt < nowSec) {

      await this.passwordResetRepo.deleteById(request.id);
      throw new Error("Reset code has expired");
    }

    const safe = await verifyPasswordNotPwned(newPassword);
    if (!safe) {
      throw new Error("New password is compromised (pwned). Please choose another.");
    }
    const hashed = await hashPassword(newPassword);
    await this.userRepo.updatePasswordHash(request.userId, hashed);

    await this.passwordResetRepo.deleteById(request.id);
  }


  private async createSessionForUser(userId: number): Promise<string> {
    const token = randomBytes(32).toString("hex");
    const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;

    await this.sessionRepo.createSession({
      id: token,
      userId,
      expiresAt
    });

    return token;
  }

  //Changed to use Crypto's randomInt, hotspot security risk
  private generateVerificationCode(): string {
    return randomInt(100000, 999999).toString();
  }


  private buildUserResponse(user: any): UserResponse {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      emailVerified: !!user.emailVerified,
      role: user.role || 'user'
    };
  }
  public async resendVerification(userId: number): Promise<void> {

    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }
    if (user.emailVerified) {
      throw new Error("User is already verified");
    }

    const code = this.generateVerificationCode();
    const expiresAt = Math.floor(Date.now() / 1000) + VERIFICATION_CODE_TTL_SECONDS;

    await this.verificationRepo.deleteRequestsByUserId(userId);
    await this.verificationRepo.createRequest({
      userId,
      email: user.email,
      code,
      expiresAt
    });

    await sendVerificationEmail(user.email, code, user.username);

  }



}
