// routes/templateRoutes.ts
import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { container } from "../container";
import { TemplateImageController } from "../controllers/templateImageController";

const { templateController } = container;
const imageController = new TemplateImageController();
const router: Router = Router();

// Multer: store in memory buffer (sharp processes before saving to disk)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
    cb(null, allowed.includes(file.mimetype));
  },
});

const asyncHandler = (
  fn: (req: Request, res: Response) => Promise<void>
) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res)).catch(next);
};

// ─── Image routes (BEFORE /:id to avoid route conflicts) ────────
router.post("/images/upload", upload.single("image"), asyncHandler(imageController.upload.bind(imageController)));
router.get("/images/:userId/:filename", asyncHandler(imageController.serve.bind(imageController)));
router.delete("/images/:userId/:filename", asyncHandler(imageController.remove.bind(imageController)));

// ─── Template CRUD ──────────────────────────────────────────────
router.post("/", asyncHandler(templateController.create.bind(templateController)));
router.get("/", asyncHandler(templateController.getAll.bind(templateController)));
router.get("/stats", asyncHandler(templateController.getStats.bind(templateController)));
router.get("/:id", asyncHandler(templateController.getById.bind(templateController)));
router.put("/:id", asyncHandler(templateController.update.bind(templateController)));
router.delete("/:id", asyncHandler(templateController.delete.bind(templateController)));

// ─── Template Actions ───────────────────────────────────────────
router.post("/:id/duplicate", asyncHandler(templateController.duplicate.bind(templateController)));
router.post("/:id/publish", asyncHandler(templateController.publish.bind(templateController)));
router.post("/:id/unpublish", asyncHandler(templateController.unpublish.bind(templateController)));

export default router;