// routes/index.ts — UPDATED WITH TEMPLATE ROUTES
//
// Add the highlighted lines to your existing routes/index.ts

import { Router } from "express";
import authRoutes from "./authRoutes";
import documentRoutes from "./documentRoutes";
import draftRoutes from "./draftRoutes";
import azureAdRoutes from "./azureAdRoutes";
import { dataFetchingProxy } from "../middlewares/dataFetchingMiddleware";

import type { Router as ExpressRouter } from "express";
import { documentCreationProxy } from "../middlewares/documentCreationMiddleware";
import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";
import profileRoutes from "./profileRoutes";
import projectFolderRoutes from "./projectFolderRoutes";
import templateRoutes from "./templateRoutes";  // ← NEW
import adminRoutes from "./adminRoutes";
import clientLogRoutes from "./clientLogRoutes";

const router: ExpressRouter = Router();

router.use("/auth", authRoutes);
router.use("/documents", authMiddleware, documentRoutes);
router.use("/drafts", authMiddleware, draftRoutes);
router.use('/auth/azure', azureAdRoutes);
// Template delete is admin-only — must be registered BEFORE the general data-fetching proxy
router.delete("/data-fetching/delete-doc", authMiddleware, adminMiddleware, dataFetchingProxy);
router.use("/data-fetching", authMiddleware, dataFetchingProxy);
router.use("/document-creation", authMiddleware, documentCreationProxy);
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