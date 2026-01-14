// routes/documentRoutes.ts
import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { container } from "../container";
import { dataFetchingUploadProxy } from "../middlewares/dataFetchingMiddleware";

const router: Router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  }
});

const { documentController, archiveController } = container;

const asyncHandler = <T = any>(
  fn: (req: Request, res: Response, next?: NextFunction) => Promise<T>
) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Store document from document-creation service
router.post(
  "/store",
  upload.single('file'),
  asyncHandler(documentController.storeDocument.bind(documentController))
);

// Upload template: proxy multipart upload to data-fetching service `/upload-doc`
router.post(
  "/upload-doc",
  dataFetchingUploadProxy
  // asyncHandler(documentController.uploadTemplate.bind(documentController)) Maybe we can use this later if we want to store uploads PER users

);

// Get user's documents
router.get(
  "/list",
  asyncHandler(documentController.getUserDocuments.bind(documentController))
);

// Download specific document
router.get(
  "/download/:id",
  asyncHandler(documentController.downloadDocument.bind(documentController))
);

// Get dashboard stats
router.get(
  "/stats",
  asyncHandler(documentController.getDashboardStats.bind(documentController))
);

// Delete document 
router.delete(
  "/:id",
  asyncHandler(documentController.deleteDocument.bind(documentController))
);

// Archive endpoints

// Archive a single document
router.post(
  "/archive/:id",
  asyncHandler(archiveController.archiveDocument.bind(archiveController))
);

// Archive multiple documents in batch
router.post(
  "/archive-batch",
  asyncHandler(archiveController.archiveMultipleDocuments.bind(archiveController))
);

// Unarchive a document
router.post(
  "/unarchive/:id",
  asyncHandler(archiveController.unarchiveDocument.bind(archiveController))
);

// Get list of archived documents
router.get(
  "/archived",
  asyncHandler(archiveController.getArchivedDocuments.bind(archiveController))
);

// Get archive statistics
router.get(
  "/archive-stats",
  asyncHandler(archiveController.getArchiveStats.bind(archiveController))
);

// Download archived document (with automatic decompression)
router.get(
  "/archived/download/:id",
  asyncHandler(archiveController.downloadArchivedDocument.bind(archiveController))
);

// Archive old documents based on age
router.post(
  "/archive-old",
  asyncHandler(archiveController.archiveOldDocuments.bind(archiveController))
);

// Share document with users
router.post(
  "/share",
  asyncHandler(documentController.shareDocument.bind(documentController))
);

// Get documents shared with current user
router.get(
  "/shared",
  asyncHandler(documentController.getSharedDocuments.bind(documentController))
);

export default router;