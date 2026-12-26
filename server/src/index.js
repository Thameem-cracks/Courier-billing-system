import paymentRoutes, { razorpayWebhook } from "./routes/paymentRoutes.js";
import Booking from "./models/Booking.js";
import CreditBooking from "./models/CreditBooking.js";
import { startNotificationWorker } from "./services/bookingNotifications.js";
import express from "express";
import cors from "cors";
import "dotenv/config";
import mongoose from "mongoose";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import bulkBookingRoutes from "./routes/bulkBookingRoutes.js";

import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import courierRoutes from "./routes/courierRoutes.js";
import walkInTariffRoutes from "./routes/walkInTariffRoutes.js";
import tariffCalculatorRoutes from "./routes/tariffCalculatorRoutes.js";
import courierAWBRoutes from "./routes/courierAWBRoutes.js";
import awbStockRoutes from "./routes/awbStockRoutes.js";
import awbAllocationRoutes from "./routes/awbAllocationRoutes.js";
import walkInBookingRoutes from "./routes/walkInBookingRoutes.js";
import awbSelectionRoutes from "./routes/awbSelectionRoutes.js";
import bookingRegisterRoutes from "./routes/bookingRegisterRoutes.js";
import creditClientRoutes from "./routes/creditClientRoutes.js";
import creditClientTariffRoutes from "./routes/creditClientTariffRoutes.js";
import creditTariffCalculatorRoutes from "./routes/creditTariffCalculatorRoutes.js";
import clientAWBRoutes from "./routes/clientAWBRoutes.js";
import creditBookingRoutes from "./routes/creditBookingRoutes.js";
import receiverRoutes from "./routes/receiverRoutes.js";
import creditInvoiceRoutes from "./routes/creditInvoiceRoutes.js";
import creditPaymentRoutes from "./routes/creditPaymentRoutes.js";
import creditAgeingRoutes from "./routes/creditAgeingRoutes.js";
import creditLedgerRoutes from "./routes/creditLedgerRoutes.js";
import courierMisRoutes from "./routes/courierMisRoutes.js";


const app = express();

// ------------------------------
// Middleware
// ------------------------------

const origins = (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173").split(",").map((origin) => origin.trim());
app.use(cors({ origin: origins }));

app.post("/api/payments/razorpay/webhook", ...razorpayWebhook);

app.use(express.json({ limit: "10mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "10mb",
  })
);

// ------------------------------
// API Routes
// ------------------------------

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/bulk-bookings", bulkBookingRoutes);
app.use(
  "/api/admin",
  adminRoutes
);
app.use(
  "/api/couriers",
  courierRoutes
);
app.use(
  "/api/walk-in-tariffs",
  walkInTariffRoutes
);
app.use("/api/tariff-calculator", tariffCalculatorRoutes);
app.use("/api/courier-awbs", courierAWBRoutes);
app.use("/api/awb-stock", awbStockRoutes);

app.use("/api/awb-allocation", awbAllocationRoutes);
app.use("/api/walk-in-bookings", walkInBookingRoutes);
app.use("/api/awb-selection", awbSelectionRoutes);
app.use("/api/bookings", bookingRegisterRoutes);
app.use("/api/credit-clients", creditClientRoutes);
app.use("/api/credit-client-tariffs", creditClientTariffRoutes);
app.use(
  "/api/credit-tariff-calculator",
  creditTariffCalculatorRoutes
);
app.use("/api/client-awbs", clientAWBRoutes);

app.use("/api/receivers", receiverRoutes);
app.use("/api/credit-bookings", creditBookingRoutes);
app.use("/api/credit-invoices", creditInvoiceRoutes);
app.use("/api/credit-payments", creditPaymentRoutes);
app.use("/api/credit-ageing", creditAgeingRoutes);
app.use("/api/credit-ledger", creditLedgerRoutes);
app.use("/api/courier-mis", courierMisRoutes);
// ------------------------------
// Basic Routes
// ------------------------------

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Courier Billing System API is running",
  });
});

app.get("/api/health", (req, res) => {
  const mongoConnected =
    mongoose.connection.readyState === 1;

  res.status(200).json({
    success: true,
    status: "OK",
    message: "Courier Billing System server is healthy",

    server: {
      status: "ONLINE",
      environment: process.env.NODE_ENV || "development",
    },

    database: {
      status: mongoConnected ? "CONNECTED" : "DISCONNECTED",
      name: mongoose.connection.name || "Not Connected",
    },

    timestamp: new Date().toISOString(),
  });
});
// ------------------------------
// 404 Handler
// ------------------------------

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || (error.code === "LIMIT_FILE_SIZE" ? 413 : 500);
  if (status >= 500) console.error(error.message);
  res.status(status).json({ success: false, message: status >= 500 ? "Request failed." : error.message });
});

// ------------------------------
// Start Server
// ------------------------------

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required.");
    await connectDB();
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    startNotificationWorker([Booking, CreditBooking]);

    app.listen(Number(PORT), process.env.HOST || "127.0.0.1", () => {
      console.log("---------------------------------------");
      console.log(" Courier Billing System");
      console.log(` Environment : ${process.env.NODE_ENV}`);
      console.log(` Server      : http://localhost:${PORT}`);
      console.log("---------------------------------------");
    });
  } catch (error) {
    console.error("Unable to start server:", error.message);
    process.exit(1);
  }
};

startServer();