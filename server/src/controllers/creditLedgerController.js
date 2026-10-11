
import mongoose from "mongoose";
import CreditClient from "../models/CreditClient.js";
import CreditInvoice from "../models/CreditInvoice.js";
import CreditPayment from "../models/CreditPayment.js";

const toPaise = (value) =>
  Math.round(Number(value || 0) * 100);

const fromPaise = (value) => value / 100;

function parseDate(value, endOfDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
    return null;
  }

  const date = new Date(
    `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+05:30`
  );

  if (Number.isNaN(date.getTime())) return null;

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date)
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value])
  );

  return `${parts.year}-${parts.month}-${parts.day}` === value
    ? date
    : null;
}

export const getCreditClientLedger = async (req, res) => {
  try {
    const { clientId, fromDate, toDate } = req.query;

    if (!mongoose.isValidObjectId(clientId)) {
      return res.status(400).json({
        success: false,
        message: "Valid Credit Client ID is required.",
      });
    }

    const from = parseDate(fromDate);
    const to = parseDate(toDate, true);

    if (!from || !to || from > to) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid date range.",
      });
    }

    const client = await CreditClient.findById(clientId).lean();

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Credit Client not found.",
      });
    }

    const [invoices, payments] = await Promise.all([
      CreditInvoice.find({
        client: clientId,
        invoiceStatus: "FINAL",
        generationStatus: "COMPLETE",
        invoiceDate: { $lte: to },
      })
        .select(
          "invoiceNumber invoiceDate grandTotal invoiceStatus"
        )
        .lean(),

      CreditPayment.find({
        client: clientId,
        status: "RECEIVED",
        paymentDate: { $lte: to },
      })
        .select(
          "receiptNumber paymentDate amount paymentMode referenceNumber invoice"
        )
        .lean(),
    ]);

    const entries = [];

    for (const invoice of invoices) {
      entries.push({
        id: String(invoice._id),
        date: invoice.invoiceDate,
        type: "INVOICE",
        reference: invoice.invoiceNumber,
        particulars: `Credit Invoice ${invoice.invoiceNumber}`,
        debitPaise: toPaise(invoice.grandTotal),
        creditPaise: 0,
      });
    }

    for (const payment of payments) {
      entries.push({
        id: String(payment._id),
        date: payment.paymentDate,
        type: "PAYMENT",
        reference: payment.receiptNumber,
        particulars:
          `Payment Received - ${payment.paymentMode}` +
          (payment.referenceNumber
            ? ` (${payment.referenceNumber})`
            : ""),
        debitPaise: 0,
        creditPaise: toPaise(payment.amount),
      });
    }

    entries.sort((a, b) => {
      const dateDifference =
        new Date(a.date).getTime() -
        new Date(b.date).getTime();

      if (dateDifference !== 0) return dateDifference;

      if (a.type !== b.type) {
        return a.type === "INVOICE" ? -1 : 1;
      }

      return a.id.localeCompare(b.id);
    });

    let openingPaise = 0;
    let debitPaise = 0;
    let creditPaise = 0;

    const statement = [];

    for (const entry of entries) {
      if (new Date(entry.date) < from) {
        openingPaise +=
          entry.debitPaise - entry.creditPaise;
        continue;
      }

      debitPaise += entry.debitPaise;
      creditPaise += entry.creditPaise;

      statement.push(entry);
    }

    let runningPaise = openingPaise;

    const rows = statement.map((entry) => {
      runningPaise +=
        entry.debitPaise - entry.creditPaise;

      return {
        id: entry.id,
        date: entry.date,
        type: entry.type,
        reference: entry.reference,
        particulars: entry.particulars,
        debit: fromPaise(entry.debitPaise),
        credit: fromPaise(entry.creditPaise),
        balance: fromPaise(runningPaise),
      };
    });

    return res.json({
      success: true,
      client: {
        _id: client._id,
        companyName: client.companyName,
        clientCode: client.clientCode,
        billingAddress: client.billingAddress,
        city: client.city,
        state: client.state,
        pincode: client.pincode,
        gstin: client.gstin,
      },
      period: {
        fromDate,
        toDate,
      },
      summary: {
        openingBalance: fromPaise(openingPaise),
        totalDebit: fromPaise(debitPaise),
        totalCredit: fromPaise(creditPaise),
        closingBalance: fromPaise(runningPaise),
        transactionCount: rows.length,
      },
      entries: rows,
    });
  } catch (error) {
    console.error("Credit Ledger Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate client ledger.",
    });
  }
};
