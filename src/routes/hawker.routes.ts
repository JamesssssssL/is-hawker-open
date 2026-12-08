import { Router } from "express";
import {
  getHawkerCentres,
} from "../controllers/hawker.controller.js";

const router = Router();

// GET /api/hawkers?q=<hawker centre name or location>
router.get("/", getHawkerCentres);

export default router;
