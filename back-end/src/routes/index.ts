import { Router } from "express";
import authRoutes from "./authRoutes";
import documentRoutes from "./documentRoutes";
import azureAdRoutes from "./azureAdRoutes";

import type { Router as ExpressRouter } from "express";
const router: ExpressRouter = Router();

router.use("/auth", authRoutes);
router.use("/documents", documentRoutes);
router.use('/auth/azure', azureAdRoutes);


router.get("/error-test", (_req, _res) => {
    throw new Error("Test error from route");
  });
  

export default router;
