import { Router } from "express";
import authRoutes from "./authRoutes";
import documentRoutes from "./documentRoutes";
import draftRoutes from "./draftRoutes";
import azureAdRoutes from "./azureAdRoutes";
import { dataFetchingProxy } from "../middlewares/dataFetchingMiddleware";

import type { Router as ExpressRouter } from "express";
import { documentCreationProxy } from "../middlewares/documentCreationMiddleware";
import { authMiddleware } from "../middlewares/authMiddleware";
import profileRoutes from "./profileRoutes";
import projectFolderRoutes from "./projectFolderRoutes";
import adminRoutes from "./adminRoutes";

const router: ExpressRouter = Router();

router.use("/auth", authRoutes);
router.use("/documents", authMiddleware, documentRoutes);
router.use("/drafts", authMiddleware, draftRoutes);  // ← ADD authMiddleware HERE
router.use('/auth/azure', azureAdRoutes);
router.use("/data-fetching", authMiddleware, dataFetchingProxy);
router.use("/document-creation", authMiddleware, documentCreationProxy)
router.use("/documents", authMiddleware, documentRoutes);
router.use("/profile", authMiddleware, profileRoutes)
router.use("/project-folders", authMiddleware, projectFolderRoutes)
router.use("/profile", authMiddleware, profileRoutes)
router.use("/admin", authMiddleware, adminRoutes);

router.use("/health", (_req, res) => {
  res.status(200).send("OK");
});


router.get("/error-test", (_req, _res) => {
  throw new Error("Test error from route");
});


export default router;