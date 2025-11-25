import { Router } from "express";
import { container } from "../container";

const router = Router();

router.get("/login", (req, res) => container.azureAdController.login(req, res));


router.get("/callback", (req, res) => container.azureAdController.callback(req, res));


router.post("/logout", (req, res) => container.azureAdController.logout(req, res));


router.get("/me", (req, res) => container.azureAdController.getProfile(req, res));


router.get("/health", (req, res) => container.azureAdController.health(req, res));

export default router;