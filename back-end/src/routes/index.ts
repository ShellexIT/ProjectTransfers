import { Router } from "express";
import authRoutes from "./authRoutes";
import documentRoutes from "./documentRoutes";
import azureAdRoutes from "./azureAdRoutes";
import {dataFetchingProxy} from "../middlewares/dataFetchingMiddleware";

import type { Router as ExpressRouter } from "express";
import { documentCreationProxy } from "../middlewares/documentCreationMiddleware";
import { authMiddleware } from "../middlewares/authMiddleware";
const router: ExpressRouter = Router();

router.use("/auth", authRoutes);
router.use("/documents", documentRoutes);
router.use('/auth/azure', azureAdRoutes);

router.use("/data-fetching", 
  authMiddleware,
  (req, res, next) => {
  console.log(`Proxying request to data-fetching service: ${req.method} ${req.originalUrl}`);
  next();
}, dataFetchingProxy);

router.use("/document-creation",
  authMiddleware,
   (req, res, next) => {
  console.log(`Proxying request to document-creation service: ${req.method} ${req.originalUrl}`);
  next();
}, documentCreationProxy)

router.use("/health", (_req, res) => {
  res.status(200).send("OK");
});


router.get("/error-test", (_req, _res) => {
    throw new Error("Test error from route");
  });
  

export default router;
