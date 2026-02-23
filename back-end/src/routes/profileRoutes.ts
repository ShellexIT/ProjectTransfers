import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import crypto from "crypto";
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
    const { jobTitle, department, removeAvatar } = req.body;
    const shouldRemoveAvatar = removeAvatar === "true" || removeAvatar === true;
    const file = req.file;

    const profile = await container.profileRepository.upsert(userId, {
      jobTitle,
      department,
      avatarData: shouldRemoveAvatar ? null : file ? file.buffer : undefined,
      avatarMimeType: shouldRemoveAvatar ? null : file ? file.mimetype : undefined,
      clearAvatar: shouldRemoveAvatar,
    });

    res.json({ profile });
  })
);

router.get(
  "/avatar",
  authMiddleware,
  asyncHandler(async (req, res) => {
    const userId = (req as any).userId as number;
    const avatar = await container.profileRepository.findAvatarByUserId(userId);
    if (!avatar?.avatarData || !avatar.avatarMimeType) return res.status(404).end();

    // Generate ETag from avatar content for cache validation
    const etag = crypto.createHash("md5").update(avatar.avatarData).digest("hex");

    // If the client already has this version, return 304
    if (req.headers["if-none-match"] === etag) {
      return res.status(304).end();
    }

    res.setHeader("Content-Type", avatar.avatarMimeType);
    res.setHeader("Cache-Control", "private, max-age=3600, must-revalidate");
    res.setHeader("ETag", etag);
    res.send(avatar.avatarData);
  })
);

router.get(
  "/",
  authMiddleware,
  asyncHandler(async (req, res) => {
    const userId = (req as any).userId as number;
    // Uses the lightweight query that excludes avatar_data
    const profile = await container.profileRepository.findByUserId(userId);
    res.json({ profile });
  })
);

export default router;