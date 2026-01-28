
import { Router } from "express";
import { container } from "../container";

const router = Router();

router.post("/", (req, res) => container.draftController.createDraft(req, res));
router.get("/", (req, res) => container.draftController.getDrafts(req, res));
router.get("/:id", (req, res) => container.draftController.getDraft(req, res));
router.put("/:id", (req, res) => container.draftController.updateDraft(req, res));
router.delete("/:id", (req, res) => container.draftController.deleteDraft(req, res));

export default router;
