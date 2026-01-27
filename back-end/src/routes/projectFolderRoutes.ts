import { Router, Request, Response, NextFunction } from "express";
import { container } from "../container";

const router: Router = Router();

const asyncHandler = <T = any>(
  fn: (req: Request, res: Response, next?: NextFunction) => Promise<T>
) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

const { projectFolderController } = container;

router.get(
  "/",
  asyncHandler(projectFolderController.getProjects.bind(projectFolderController))
);

router.post(
  "/",
  asyncHandler(projectFolderController.createProject.bind(projectFolderController))
);

router.put(
  "/:id",
  asyncHandler(projectFolderController.updateProject.bind(projectFolderController))
);

router.delete(
  "/:id",
  asyncHandler(projectFolderController.deleteProject.bind(projectFolderController))
);

export default router;