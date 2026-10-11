
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getClientAWBs,
  allocateClientAWBs,
  getAvailableClientAWBs,
  cancelClientAWB,
} from "../controllers/clientAWBController.js";

const router = express.Router();

router.use(protect);

router.get("/", getClientAWBs);
router.get("/available", getAvailableClientAWBs);
router.post("/allocate", allocateClientAWBs);
router.patch("/:id/cancel", cancelClientAWB);

export default router;
