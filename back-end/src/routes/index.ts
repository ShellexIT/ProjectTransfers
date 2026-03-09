// routes/index.ts — UPDATED WITH TEMPLATE ROUTES
//
// Add the highlighted lines to your existing routes/index.ts

import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import authRoutes from "./authRoutes";
import documentRoutes from "./documentRoutes";
import draftRoutes from "./draftRoutes";
import azureAdRoutes from "./azureAdRoutes";
import { dataFetchingProxy, dataFetchingUploadProxy } from "../middlewares/dataFetchingMiddleware";

import type { Router as ExpressRouter } from "express";
import { documentCreationProxy, checkDocumentLimit } from "../middlewares/documentCreationMiddleware";
import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";
import profileRoutes from "./profileRoutes";
import projectFolderRoutes from "./projectFolderRoutes";
import templateRoutes from "./templateRoutes";  // ← NEW
import adminRoutes from "./adminRoutes";
import clientLogRoutes from "./clientLogRoutes";
import { container } from "../container";
import logger from "../config/logger.config";

const router: ExpressRouter = Router();

// Multer for reading template upload size (memory storage, 200MB absolute cap)
const templateUploadParser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }
});

/**
 * Pre-proxy middleware: enforce MAX_UPLOAD_SIZE_MB for template uploads.
 * This runs BEFORE the proxy, using the parsed file from multer.
 */
async function checkUploadSize(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const maxSizeSetting = await container.systemSettingsService.getSetting('MAX_UPLOAD_SIZE_MB');
    const maxSizeMb = Number(maxSizeSetting);

    if (maxSizeMb > 0 && req.file) {
      const fileSizeMb = req.file.size / (1024 * 1024);
      if (fileSizeMb > maxSizeMb) {
        logger.warn(`[Upload Size] File ${fileSizeMb.toFixed(2)} MB exceeds limit of ${maxSizeMb} MB`);
        res.status(413).json({
          success: false,
          errorCode: 'FILE_TOO_LARGE',
          message: `File size (${fileSizeMb.toFixed(1)} MB) exceeds the maximum allowed upload size of ${maxSizeMb} MB.`
        });
        return;
      }
    }
    next();
  } catch (err: any) {
    logger.error(`[Upload Size] Error checking upload size: ${err.message}`);
    next(); // fail-open
  }
}

router.use("/auth", authRoutes);
router.use("/documents", authMiddleware, documentRoutes);
router.use("/drafts", authMiddleware, draftRoutes);
router.use('/auth/azure', azureAdRoutes);
// Template delete is admin-only — must be registered BEFORE the general data-fetching proxy
router.delete("/data-fetching/delete-doc", authMiddleware, adminMiddleware, dataFetchingProxy);
router.use("/data-fetching", authMiddleware, dataFetchingProxy);
router.use("/document-creation", authMiddleware, checkDocumentLimit, documentCreationProxy);

router.use("/documents", authMiddleware, documentRoutes);
router.use("/profile", authMiddleware, profileRoutes)
router.use("/project-folders", authMiddleware, projectFolderRoutes)
router.use("/profile", authMiddleware, profileRoutes)
router.use("/templates", authMiddleware, templateRoutes);
router.use("/admin", authMiddleware, adminRoutes);
// Client logging endpoint - open to capture all errors including auth failures
router.use("/client-logs", clientLogRoutes);

router.use("/health", (_req, res) => {
  res.status(200).send("OK");
});

router.get("/error-test", (_req, _res) => {
  throw new Error("Test error from route");
});

export default router;