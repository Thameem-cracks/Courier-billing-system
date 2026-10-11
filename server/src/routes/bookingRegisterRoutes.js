
import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { getAllBookings } from "../controllers/bookingRegisterController.js";

const router = express.Router();

router.use(protect);

router.get("/", getAllBookings);

export default router;
