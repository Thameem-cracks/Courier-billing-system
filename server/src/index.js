import express from "express";
import cors from "cors";
import "dotenv/config";
import mongoose from "mongoose";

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

app.use(cors());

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

// ------------------------------
// Start Server
// ------------------------------

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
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