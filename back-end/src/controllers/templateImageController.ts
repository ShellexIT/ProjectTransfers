// controllers/templateImageController.ts
//
// Handles image uploads for the template builder.
// Images are compressed to WebP using sharp, stored on disk,
// and served via a static URL. TipTap stores only the URL.

import { Request, Response } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";

// Optional: use sharp for compression. Falls back to raw save if sharp isn't available.
let sharp: any;
try {
  sharp = require("sharp");
} catch {
  console.warn("sharp not installed — images will be saved without compression. Run: npm install sharp");
}

const IMAGES_DIR = process.env.TEMPLATE_IMAGES_PATH || "/sharedFiles/template-images";
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB raw upload limit
const COMPRESSED_MAX_WIDTH = 1200; // Max width in pixels
const COMPRESSED_QUALITY = 80; // WebP quality (1-100)

export class TemplateImageController {
  /**
   * POST /api/templates/images/upload
   * Accepts: multipart/form-data with field "image"
   * Returns: { url: "/api/templates/images/<filename>" }
   */
  public async upload(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const file = (req as any).file;
      if (!file) {
        res.status(400).json({ error: "No image file provided" });
        return;
      }

      // Validate file type
      const allowedMimes = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
      if (!allowedMimes.includes(file.mimetype)) {
        res.status(400).json({ error: "Invalid file type. Allowed: JPEG, PNG, GIF, WebP, SVG" });
        return;
      }

      // Validate size
      if (file.size > MAX_FILE_SIZE) {
        res.status(400).json({ error: "File too large. Maximum size: 10MB" });
        return;
      }

      // Ensure images directory exists
      const userDir = path.join(IMAGES_DIR, String(userId));
      if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
      }

      // Generate unique filename
      const hash = crypto.randomBytes(8).toString("hex");
      const timestamp = Date.now();

      let filename: string;
      let outputBuffer: Buffer;

      if (sharp && file.mimetype !== "image/svg+xml") {
        // Compress with sharp → WebP
        filename = `${timestamp}_${hash}.webp`;
        outputBuffer = await sharp(file.buffer)
          .resize({ width: COMPRESSED_MAX_WIDTH, withoutEnlargement: true })
          .webp({ quality: COMPRESSED_QUALITY })
          .toBuffer();
      } else {
        // No compression (sharp unavailable or SVG)
        const ext = file.mimetype.split("/")[1].replace("svg+xml", "svg");
        filename = `${timestamp}_${hash}.${ext}`;
        outputBuffer = file.buffer;
      }

      const filePath = path.join(userDir, filename);
      fs.writeFileSync(filePath, outputBuffer);

      // Return the URL that the frontend will embed in TipTap
      const imageUrl = `/api/templates/images/${userId}/${filename}`;

      res.status(200).json({
        url: imageUrl,
        filename,
        originalSize: file.size,
        compressedSize: outputBuffer.length,
        compressionRatio: file.size > 0
          ? Math.round((1 - outputBuffer.length / file.size) * 100) + "%"
          : "0%",
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Upload failed";
      res.status(500).json({ error: message });
    }
  }

  /**
   * GET /api/templates/images/:userId/:filename
   * Serves the image file with proper caching headers
   */
  public async serve(req: Request, res: Response): Promise<void> {
    try {
      const { userId, filename } = req.params;

      // Sanitize to prevent path traversal
      const safeName = path.basename(filename);
      const safeUserId = path.basename(userId);
      const filePath = path.join(IMAGES_DIR, safeUserId, safeName);

      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: "Image not found" });
        return;
      }

      // Set content type based on extension
      const ext = path.extname(safeName).toLowerCase();
      const mimeTypes: Record<string, string> = {
        ".webp": "image/webp",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".gif": "image/gif",
        ".svg": "image/svg+xml",
      };

      const contentType = mimeTypes[ext] || "application/octet-stream";

      // Cache for 1 year (images are immutable — unique filenames)
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");

      const fileBuffer = fs.readFileSync(filePath);
      res.send(fileBuffer);
    } catch (error) {
      res.status(500).json({ error: "Failed to serve image" });
    }
  }

  /**
   * DELETE /api/templates/images/:userId/:filename
   * Only the image owner can delete
   */
  public async remove(req: Request, res: Response): Promise<void> {
    try {
      const currentUserId = (req as any).userId;
      const { userId, filename } = req.params;

      if (String(currentUserId) !== String(userId)) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }

      const safeName = path.basename(filename);
      const filePath = path.join(IMAGES_DIR, String(userId), safeName);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      res.status(200).json({ message: "Image deleted" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete image" });
    }
  }
}