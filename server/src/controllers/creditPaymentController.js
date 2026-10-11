
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import CreditInvoice from "../models/CreditInvoice.js";
import CreditPayment from "../models/CreditPayment.js";

const round = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const modes = [
  "CASH", "UPI", "NEFT", "RTGS",
  "IMPS", "CHEQUE", "OTHER",
];

const getStatus = (paid, total) => {
  if (paid >= total) return "PAID";
  if (paid > 0) return "PARTIAL";
  return "UNPAID";
};

export const createCreditPayment = async (req, res) => {
  try {
    const {
      invoice: invoiceId,
      amount,
      paymentDate,
      paymentMode,
      referenceNumber = "",
      bankName = "",
      remarks = "",
      idempotencyKey,
    } = req.body;

    if (!mongoose.isValidObjectId(invoiceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Invoice ID.",
      });
    }

    if (
      typeof idempotencyKey !== "string" ||
      idempotencyKey.length < 16 ||
      idempotencyKey.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "A unique payment request key is required.",
      });
    }

    const numericAmount = Number(amount);

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      !Number.isInteger(numericAmount * 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid amount with up to 2 decimal places.",
      });
    }

    if (!modes.includes(paymentMode)) {
      return res.status(400).json({
        success: false,
        message: "Select a valid payment mode.",
      });
    }

    if (
      paymentMode !== "CASH" &&
      !String(referenceNumber).trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment reference number is required.",
      });
    }

    const existingPayment = await CreditPayment.findOne({
      idempotencyKey,
    });

    if (existingPayment) {
      return res.json({
        success: true,
        duplicate: true,
        payment: existingPayment,
      });
    }

    const invoice = await CreditInvoice.findById(invoiceId);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    if (
      invoice.invoiceStatus === "CANCELLED" ||
      invoice.generationStatus !== "COMPLETE"
    ) {
      return res.status(409).json({
        success: false,
        message: "This invoice is not eligible for payment.",
      });
    }

    // Only accept payment on finalized invoices.
    if (invoice.invoiceStatus !== "FINAL") {
      return res.status(409).json({
        success: false,
        message: "Finalize the invoice before collecting payment.",
      });
    }

    const total = round(invoice.grandTotal);
    const currentPaid = round(invoice.paidAmount || 0);
    const nextPaid = round(currentPaid + numericAmount);
    const nextOutstanding = round(total - nextPaid);

    if (nextOutstanding < 0) {
      return res.status(400).json({
        success: false,
        message: "Payment exceeds the outstanding amount.",
      });
    }

    const updated = await CreditInvoice.findOneAndUpdate(
      {
        _id: invoiceId,
        invoiceStatus: "FINAL",
        generationStatus: "COMPLETE",
        paidAmount: invoice.paidAmount || 0,
      },
      {
        $set: {
          paidAmount: nextPaid,
          outstandingAmount: nextOutstanding,
          paymentStatus: getStatus(nextPaid, total),
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: "Invoice balance changed. Refresh and retry.",
      });
    }

    const receiptNumber =
      `RCP-${Date.now()}-${randomUUID()
        .slice(0, 8)
        .toUpperCase()}`;

    let payment;

    try {
      payment = await CreditPayment.create({
        receiptNumber,
        invoice: invoice._id,
        client: invoice.client,
        amount: numericAmount,
        paymentDate: paymentDate
          ? new Date(paymentDate)
          : new Date(),
        paymentMode,
        referenceNumber,
        bankName,
        remarks,
        idempotencyKey,
        status: "RECEIVED",
      });
    } catch (error) {
      // Do not automatically release the invoice balance.
      // The payment record may have been saved before an
      // interrupted response. Reconciliation is required.
      console.error("Payment record save failed:", error);

      return res.status(503).json({
        success: false,
        message:
          "Payment balance may have been updated. " +
          "Do not retry with a new request key. " +
          "Administrator reconciliation is required.",
        invoiceId,
        idempotencyKey,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Payment recorded successfully.",
      payment,
      invoice: updated,
    });
  } catch (error) {
    console.error("Credit Payment:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to record payment.",
    });
  }
};

export const getCreditPayments = async (req, res) => {
  try {
    const filter = {};

    if (req.query.invoice) {
      if (!mongoose.isValidObjectId(req.query.invoice)) {
        return res.status(400).json({
          success: false,
          message: "Invalid Invoice ID.",
        });
      }

      filter.invoice = req.query.invoice;
    }

    if (req.query.client) {
      if (!mongoose.isValidObjectId(req.query.client)) {
        return res.status(400).json({
          success: false,
          message: "Invalid Client ID.",
        });
      }

      filter.client = req.query.client;
    }

    const payments = await CreditPayment.find(filter)
      .populate("client", "companyName clientCode")
      .populate("invoice", "invoiceNumber grandTotal")
      .sort({ paymentDate: -1 })
      .lean();

    return res.json({
      success: true,
      count: payments.length,
      payments,
    });
  } catch (error) {
    console.error("Get Payments:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch payments.",
    });
  }
};

export const getCreditOutstandings = async (req, res) => {
  try {
    const invoices = await CreditInvoice.find({
      invoiceStatus: "FINAL",
      generationStatus: "COMPLETE",
      paymentStatus: { $ne: "PAID" },
    })
      .populate("client", "companyName clientCode")
      .sort({ invoiceDate: 1 })
      .lean();

    const today = new Date();

    const records = invoices
      .map((invoice) => {
        const total = round(invoice.grandTotal);
        const paid = round(invoice.paidAmount || 0);
        const outstanding = round(total - paid);

        const due = invoice.dueDate
          ? new Date(invoice.dueDate)
          : null;

        const overdueDays = due
          ? Math.max(
              0,
              Math.floor(
                (today.getTime() - due.getTime()) / 86400000
              )
            )
          : null;

        return {
          invoiceId: invoice._id,
          invoiceNumber: invoice.invoiceNumber,
          invoiceDate: invoice.invoiceDate,
          dueDate: invoice.dueDate,
          client: invoice.client,
          grandTotal: total,
          paidAmount: paid,
          outstandingAmount: outstanding,
          overdueDays,
        };
      })
      .filter((record) => record.outstandingAmount > 0);

    return res.json({
      success: true,
      records,
      totalOutstanding: round(
        records.reduce(
          (sum, record) =>
            sum + record.outstandingAmount,
          0
        )
      ),
    });
  } catch (error) {
    console.error("Get Outstandings:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch outstanding balances.",
    });
  }
};

export const getCreditPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID.",
      });
    }

    const payment = await CreditPayment.findById(id)
      .populate(
        "client",
        "companyName clientCode billingAddress city state pincode gstin"
      )
      .populate(
        "invoice",
        "invoiceNumber invoiceDate grandTotal paidAmount outstandingAmount paymentStatus"
      )
      .lean();

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment receipt not found.",
      });
    }

    return res.json({
      success: true,
      payment,
    });
  } catch (error) {
    console.error("Get Credit Payment:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve payment receipt.",
    });
  }
};
