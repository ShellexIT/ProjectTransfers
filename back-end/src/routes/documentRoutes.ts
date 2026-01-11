// routes/documentRoutes.ts
import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { container } from "../container";

const router: Router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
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

export default router;