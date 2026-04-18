import { Resend } from "resend";
import { getVerificationEmailHtml, getPasswordResetEmailHtml } from "./emailTemplate";
import logger from "../config/logger.config";

const resendApiKey = process.env.RESEND_API_KEY?.trim();
const resend = resendApiKey ? new Resend(resendApiKey) : null;

if (!resend) {
  logger.warn("RESEND_API_KEY is not set; email delivery is disabled");
}

export async function sendVerificationEmail(email: string, code: string, username: string) {
  if (!resend) {
    logger.warn(`Skipping verification email to ${email} because RESEND_API_KEY is missing`);
    return;
  }

  const htmlContent = getVerificationEmailHtml(code, username);
  try {
    await resend.emails.send({
      from: "no-reply@cu-oncampus.ca",
      to: email,
      subject: "Verify Your Email - Shellex",
      html: htmlContent,
    });
    logger.info(`Verification email sent to ${email}`);
  } catch (error) {
    logger.error("Failed to send verification email:", error);
    throw new Error("Failed to send verification email.");
  }
}

export async function sendPasswordResetEmail(email: string, code: string, username: string) {
  if (!resend) {
    logger.warn(`Skipping password reset email to ${email} because RESEND_API_KEY is missing`);
    return;
  }

  const htmlContent = getPasswordResetEmailHtml(code, username);
  try {
    await resend.emails.send({
      from: "no-reply@cu-oncampus.ca",
      to: email,
      subject: "Reset Your Password - Shellex",
      html: htmlContent,
    });
    logger.info(`Password reset email sent to ${email}`);
  } catch (error) {
    logger.error("Failed to send password reset email:", error);
    throw new Error("Failed to send password reset email.");
  }
}
