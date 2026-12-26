import express, { Router } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

export const razorpayWebhook = [
  express.raw({ type: "application/json", limit: "256kb" }),
  async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) return res.sendStatus(503);
    const signature = req.get("X-Razorpay-Signature") || "";
    if (!/^[0-9a-f]{64}$/i.test(signature) || !Buffer.isBuffer(req.body)) return res.sendStatus(401);
    const expected = createHmac("sha256", secret).update(req.body).digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return res.sendStatus(401);
    let event;
    try { event = JSON.parse(req.body.toString("utf8")); } catch { return res.sendStatus(400); }
    if (event.event !== "payment_link.paid") return res.sendStatus(204);
    const link = event.payload?.payment_link?.entity;
    const payment = event.payload?.payment?.entity;
    if (!link?.id || link.status !== "paid" || link.currency !== "INR" ||
        !mongoose.isObjectIdOrHexString(link.reference_id) || !payment?.id ||
        payment.status !== "captured" || payment.currency !== "INR") return res.sendStatus(422);
    const booking = await Booking.findOne({ _id: link.reference_id, "gatewayLink.id": link.id });
    if (!booking) return res.sendStatus(409);
    const amount = Math.round(booking.charges.totalAmount * 100);
    if (link.amount !== amount || link.amount_paid !== amount || payment.amount !== amount) return res.sendStatus(422);
    if (booking.paymentStatus === "PAID") return res.sendStatus(204);
    await Booking.updateOne({ _id: booking._id, "gatewayLink.id": link.id, paymentStatus: "PENDING" }, {
      $set: { paymentStatus: "PAID", paymentReference: payment.id },
    });
    return res.sendStatus(204);
  },
];

async function razorpay(path, payload) {
  const authorization = Buffer.from(process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/payment_links" + path, {
    method: payload ? "POST" : "GET",
    headers: { Authorization: "Basic " + authorization, "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  return response.ok ? response.json() : null;
}

router.post("/walk-in/:id/link", protect, authorize("SUPER_ADMIN", "ADMIN", "MANAGER", "BOOKING_USER", "BILLING_USER"),
  async (req, res) => {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET || !process.env.RAZORPAY_WEBHOOK_SECRET) {
      return res.status(503).json({ message: "Online payments are not configured." });
    }
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.sendStatus(400);
    const booking = await Booking.findOne({ _id: req.params.id, paymentMode: { $in: ["UPI", "CARD"] },
      status: { $ne: "CANCELLED" } }).lean();
    if (!booking) return res.status(404).json({ message: "Eligible online booking not found." });
    if (booking.paymentStatus === "PAID") return res.status(409).json({ message: "Payment has already been recorded." });
    if (booking.gatewayLink?.url) return res.json({ url: booking.gatewayLink.url });
    const reference = String(booking._id);
    const amount = Math.round(booking.charges.totalAmount * 100);
    if (!Number.isSafeInteger(amount) || amount < 100) return res.status(422).json({ message: "The amount is below the payment gateway minimum." });
    let link;
    try {
      link = await razorpay("", { amount, currency: "INR", reference_id: reference,
        description: "Courier booking " + booking.awbNumber, accept_partial: false,
        notify: { sms: false, email: false }, reminder_enable: false });
      if (!link) {
        const existing = await razorpay("?reference_id=" + reference);
        link = existing?.payment_links?.find((item) => item.reference_id === reference && item.amount === amount);
      }
    } catch {
      return res.status(502).json({ message: "Payment provider unavailable. Retry using this same booking." });
    }
    if (!link?.id || !link.short_url || link.reference_id !== reference) {
      return res.status(502).json({ message: "Unable to obtain the payment link." });
    }
    await Booking.updateOne({ _id: booking._id, "gatewayLink.id": null }, {
      $set: { gatewayLink: { id: link.id, url: link.short_url } },
    });
    return res.json({ url: link.short_url });
  });

export default router;
