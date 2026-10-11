
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getCreditAgeing } from "../controllers/creditAgeingController.js";

const router = express.Router();

router.use(protect);

router.get("/", getCreditAgeing);

export default router;
