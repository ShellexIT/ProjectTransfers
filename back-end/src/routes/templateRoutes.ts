import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { container } from "../container";
import { TemplateImageController } from "../controllers/templateImageController";

const { templateController } = container;
const { lockedTemplateController } = container;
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

const lockedUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    cb(null, file.originalname.toLowerCase().endsWith(".docx"));
  },
});

const asyncHandler = (
  fn: (req: Request, res: Response) => Promise<void>
) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res)).catch(next);
};

router.post("/images/upload", upload.single("image"), asyncHandler(imageController.upload.bind(imageController)));
router.get("/images/:userId/:filename", asyncHandler(imageController.serve.bind(imageController)));
router.delete("/images/:userId/:filename", asyncHandler(imageController.remove.bind(imageController)));

router.post("/locked", lockedUpload.single("file"), asyncHandler(lockedTemplateController.create.bind(lockedTemplateController)));
router.get("/locked", asyncHandler(lockedTemplateController.getAll.bind(lockedTemplateController)));
router.get("/locked/:id", asyncHandler(lockedTemplateController.getById.bind(lockedTemplateController)));
router.get("/locked/:id/download", asyncHandler(lockedTemplateController.download.bind(lockedTemplateController)));
router.put("/locked/:id/placeholders", asyncHandler(lockedTemplateController.updatePlaceholders.bind(lockedTemplateController)));
router.delete("/locked/:id", asyncHandler(lockedTemplateController.delete.bind(lockedTemplateController)));


router.get(
  "/placeholders-by-filename/:filename",
  asyncHandler(templateController.getPlaceholdersByFilename.bind(templateController))
);

router.post("/", asyncHandler(templateController.create.bind(templateController)));
router.get("/", asyncHandler(templateController.getAll.bind(templateController)));
router.get("/stats", asyncHandler(templateController.getStats.bind(templateController)));
router.get("/:id", asyncHandler(templateController.getById.bind(templateController)));
router.put("/:id", asyncHandler(templateController.update.bind(templateController)));
router.delete("/:id", asyncHandler(templateController.delete.bind(templateController)));

router.post("/:id/duplicate", asyncHandler(templateController.duplicate.bind(templateController)));
router.post("/:id/publish", asyncHandler(templateController.publish.bind(templateController)));
router.post("/:id/unpublish", asyncHandler(templateController.unpublish.bind(templateController)));
router.post("/:id/export", asyncHandler(templateController.export.bind(templateController)));

export default router;
