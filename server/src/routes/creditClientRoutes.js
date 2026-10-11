
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getCreditClients,
  getCreditClientById,
  createCreditClient,
  updateCreditClient,
  updateCreditClientStatus,
} from "../controllers/creditClientController.js";

const router = express.Router();

router.use(protect);

router.get("/", getCreditClients);
router.get("/:id", getCreditClientById);
router.post("/", createCreditClient);
router.put("/:id", updateCreditClient);
router.patch("/:id/status", updateCreditClientStatus);

export default router;
