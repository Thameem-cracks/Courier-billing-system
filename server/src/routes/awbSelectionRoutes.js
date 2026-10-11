
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { selectWalkInAWB } from "../controllers/awbSelectionController.js";

const router = express.Router();

router.post("/select", protect, selectWalkInAWB);

export default router;
