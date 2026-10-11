
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getReceivers,
  getReceiverByMobile,
  createReceiver,
  addReceiverAddress,
} from "../controllers/receiverController.js";

const router = express.Router();

router.use(protect);

router.get("/", getReceivers);
router.get("/mobile/:mobile", getReceiverByMobile);
router.post("/", createReceiver);
router.post("/mobile/:mobile/address", addReceiverAddress);

export default router;
