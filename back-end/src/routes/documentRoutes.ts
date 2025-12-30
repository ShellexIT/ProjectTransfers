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

const { documentController } = container;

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
// This route is mounted under `/documents` in the main router, so the
// proxy is configured to rewrite `^/upload` -> `/upload-doc`.
router.post(
  "/upload",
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

export default router;