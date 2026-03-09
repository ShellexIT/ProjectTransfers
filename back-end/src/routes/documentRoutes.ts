// routes/documentRoutes.ts
import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { container } from "../container";
import { dataFetchingUploadProxy } from "../middlewares/dataFetchingMiddleware";
import logger from "../config/logger.config";

const router: Router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit for generated doc storage
  }
});

/**
 * Enforce MAX_UPLOAD_SIZE_MB for template uploads by inspecting
 * the Content-Length header. This check runs before the proxy so
 * we never buffer the entire file into memory.
 */
async function checkTemplateUploadSize(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const maxSizeSetting = await container.systemSettingsService.getSetting('MAX_UPLOAD_SIZE_MB');
    const maxSizeMb = Number(maxSizeSetting);

    if (maxSizeMb > 0) {
      const contentLength = parseInt(req.headers['content-length'] || '0', 10);
      const contentLengthMb = contentLength / (1024 * 1024);
      if (contentLengthMb > maxSizeMb) {
        const fileSizeDisplay = contentLengthMb < 1
          ? `${(contentLength / 1024).toFixed(2)} KB`
          : `${contentLengthMb.toFixed(2)} MB`;
        const limitDisplay = maxSizeMb < 1
          ? `${(maxSizeMb * 1024).toFixed(2)} KB`
          : `${maxSizeMb.toFixed(2)} MB`;
        logger.warn(`[Upload Size] Template too large: ${fileSizeDisplay} (limit: ${limitDisplay})`);
        res.status(413).json({
          success: false,
          errorCode: 'FILE_TOO_LARGE',
          message: `File size (${fileSizeDisplay}) exceeds the maximum allowed upload size of ${limitDisplay}.`
        });
        return;
      }
    }
    next();
  } catch (err: any) {
    logger.error(`[Upload Size] Error during size check: ${err.message}`);
    next(); // fail-open
  }
}

const asyncHandler = <T = any>(
  fn: (req: Request, res: Response, next?: NextFunction) => Promise<T>
) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Store document from document-creation service
router.post(
  "/store",
  upload.single('file'),
  asyncHandler((req, res) => container.documentController.storeDocument(req, res))
);

// Upload template: proxy multipart upload to data-fetching service `/upload-doc`
// MAX_UPLOAD_SIZE_MB is enforced here before proxying.
router.post(
  "/upload-doc",
  checkTemplateUploadSize,
  dataFetchingUploadProxy
);

// Download template file from data-fetching service
router.get(
  "/templates/download",
  asyncHandler((req, res) => container.documentController.downloadTemplate(req, res))
);

// Delete template file via data-fetching service
router.delete(
  "/templates/delete",
  asyncHandler((req, res) => container.documentController.deleteTemplate(req, res))
);

// Get user's documents
router.get(
  "/list",
  asyncHandler((req, res) => container.documentController.getUserDocuments(req, res))
);

// Download specific document
router.get(
  "/download/:id",
  asyncHandler((req, res) => container.documentController.downloadDocument(req, res))
);

// Get dashboard stats
router.get(
  "/stats",
  asyncHandler((req, res) => container.documentController.getDashboardStats(req, res))
);

// Delete document
router.delete(
  "/:id",
  asyncHandler((req, res) => container.documentController.deleteDocument(req, res))
);

// Archive a single document
router.post(
  "/archive/:id",
  asyncHandler((req, res) => container.archiveController.archiveDocument(req, res))
);

// Archive multiple documents in batch
router.post(
  "/archive-batch",
  asyncHandler((req, res) => container.archiveController.archiveMultipleDocuments(req, res))
);

// Unarchive a document
router.post(
  "/unarchive/:id",
  asyncHandler((req, res) => container.archiveController.unarchiveDocument(req, res))
);


// Unarchive multiple documents in batch
router.post(
  "/unarchive-batch",
  asyncHandler((req, res) => container.archiveController.unarchiveMultipleDocuments(req, res))
);

// Delete multiple documents in batch
router.post(
  "/delete-batch",
  asyncHandler((req, res) => container.documentController.deleteMultipleDocuments(req, res))
);

// Get list of archived documents
router.get(
  "/archived",
  asyncHandler((req, res) => container.archiveController.getArchivedDocuments(req, res))
);

// Get archive statistics
router.get(
  "/archive-stats",
  asyncHandler((req, res) => container.archiveController.getArchiveStats(req, res))
);

// Download archived document (with automatic decompression)
router.get(
  "/archived/download/:id",
  asyncHandler((req, res) => container.archiveController.downloadArchivedDocument(req, res))
);

// Archive old documents based on age
router.post(
  "/archive-old",
  asyncHandler((req, res) => container.archiveController.archiveOldDocuments(req, res))
);

// Get all user's favorite templates
router.get(
  "/templates/favorites",
  asyncHandler((req, res) => container.templateFavoriteController.getUserFavorites(req, res))
);

// Get favorite count
router.get(
  "/templates/favorites/count",
  asyncHandler((req, res) => container.templateFavoriteController.getFavoriteCount(req, res))
);

// Add template to favorites
router.post(
  "/templates/favorites",
  asyncHandler((req, res) => container.templateFavoriteController.addFavorite(req, res))
);

// Toggle favorite status
router.post(
  "/templates/favorites/toggle",
  asyncHandler((req, res) => container.templateFavoriteController.toggleFavorite(req, res))
);

// Check favorite status for multiple templates
router.post(
  "/templates/favorites/status",
  asyncHandler((req, res) => container.templateFavoriteController.getFavoriteStatus(req, res))
);

// Remove template from favorites
router.delete(
  "/templates/favorites",
  asyncHandler((req, res) => container.templateFavoriteController.removeFavorite(req, res))
);

// Get unseen shared documents (for login notification)
router.get(
  "/share/unseen",
  asyncHandler((req, res) => container.documentController.getUnseenShares(req, res))
);

// Mark all unseen shares as seen
router.patch(
  "/share/mark-seen",
  asyncHandler((req, res) => container.documentController.markSharesAsSeen(req, res))
);

// Share document with users
router.post(
  "/share",
  asyncHandler((req, res) => container.documentController.shareDocument(req, res))
);

// Get documents shared with current user
router.get(
  "/shared",
  asyncHandler((req, res) => container.documentController.getSharedDocuments(req, res))
);

// Move document to different folder
router.patch(
  "/:id/move",
  asyncHandler((req, res) => container.documentController.moveDocument(req, res))
);

export default router;