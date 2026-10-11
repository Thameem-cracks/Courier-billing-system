
import CreditInvoice from "../models/CreditInvoice.js";

const round = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const startOfDayUTC = (value) =>
  Date.UTC(
    value.getUTCFullYear(),
    value.getUTCMonth(),
    value.getUTCDate()
  );

export const getCreditAgeing = async (req, res) => {
  try {
    const now = new Date();
    const today = startOfDayUTC(now);

    const invoices = await CreditInvoice.find({
      invoiceStatus: "FINAL",
      generationStatus: "COMPLETE",
    })
      .populate("client", "companyName clientCode")
      .sort({ invoiceDate: 1 })
      .lean();

    const records = [];

    const summary = {
      current: 0,
      days0to30: 0,
      days31to60: 0,
      days61to90: 0,
      days90plus: 0,
      noDueDate: 0,
      totalOutstanding: 0,
    };

    for (const invoice of invoices) {
      const grandTotal = round(invoice.grandTotal || 0);
      const paidAmount = round(invoice.paidAmount || 0);
      const outstandingAmount = round(
        grandTotal - paidAmount
      );

      if (outstandingAmount <= 0) continue;

      let overdueDays = null;
      let bucket = "noDueDate";

      if (invoice.dueDate) {
        const due = new Date(invoice.dueDate);

        if (!Number.isNaN(due.getTime())) {
          overdueDays = Math.floor(
            (today - startOfDayUTC(due)) / 86400000
          );

          if (overdueDays < 0) {
            bucket = "current";
          } else if (overdueDays <= 30) {
            bucket = "days0to30";
          } else if (overdueDays <= 60) {
            bucket = "days31to60";
          } else if (overdueDays <= 90) {
            bucket = "days61to90";
          } else {
            bucket = "days90plus";
          }
        }
      }

      summary[bucket] = round(
        summary[bucket] + outstandingAmount
      );

      summary.totalOutstanding = round(
        summary.totalOutstanding + outstandingAmount
      );

      records.push({
        invoiceId: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: invoice.invoiceDate,
        dueDate: invoice.dueDate,
        clientId: invoice.client?._id || invoice.client,
        clientCode: invoice.client?.clientCode || "",
        clientName:
          invoice.clientSnapshot?.companyName ||
          invoice.client?.companyName ||
          "Unknown Client",
        grandTotal,
        paidAmount,
        outstandingAmount,
        overdueDays,
        bucket,
      });
    }

    return res.json({
      success: true,
      asOfDate: now,
      summary,
      count: records.length,
      records,
    });
  } catch (error) {
    console.error("Credit Ageing:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate outstanding ageing report.",
    });
  }
};
