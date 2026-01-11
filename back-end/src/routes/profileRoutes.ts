import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { authMiddleware } from "../middlewares/authMiddleware";
import { container } from "../container";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const router = Router();

const asyncHandler = (fn: (req: Request, res: Response, next?: NextFunction) => Promise<any>) =>
  (req: Request, res: Response, next: NextFunction) => Promise.resolve(fn(req, res, next)).catch(next);


router.put(
  "/",
  authMiddleware,
  upload.single("avatar"),
  asyncHandler(async (req, res) => {
    const userId = (req as any).userId as number;
    const { phone, jobTitle, department } = req.body;
    const file = req.file;

    const profile = await container.profileRepository.upsert(userId, {
      phone,
      jobTitle,
      department,
      avatarData: file ? file.buffer : undefined,
      avatarMimeType: file ? file.mimetype : undefined,
    });

    res.json({ profile });
  })
);

router.get(
  "/avatar",
  authMiddleware,
  asyncHandler(async (req, res) => {
    const userId = (req as any).userId as number;
    const profile = await container.profileRepository.findByUserId(userId);
    if (!profile?.avatarData || !profile.avatarMimeType) return res.status(404).end();
    res.setHeader("Content-Type", profile.avatarMimeType);
    res.send(profile.avatarData);
  })
);

router.get(
  "/",
  authMiddleware,
  asyncHandler(async (req, res) => {
    const userId = (req as any).userId as number;
    const profile = await container.profileRepository.findByUserId(userId);
    res.json({ profile });
  })
)

export default router;