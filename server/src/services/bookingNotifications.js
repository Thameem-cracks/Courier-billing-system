import bwipjs from "bwip-js";
import sharp from "sharp";
import mongoose from "mongoose";

export const notificationSchema = new mongoose.Schema({
  channel: { type: String, enum: ["EMAIL", "WHATSAPP"] },
  recipient: String,
  status: { type: String, enum: ["QUEUED", "SENDING", "SENT", "FAILED", "REVIEW"], default: "QUEUED" },
  startedAt: Date,
  completedAt: Date,
  providerId: String,
  issue: String,
});

export function bookingNotifications(sender, receiver, consent) {
  const emails = [sender.email, receiver.email].map((email) => String(email || "").trim().toLowerCase())
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  const phones = consent === true
    ? [sender.mobile, receiver.mobile].map(String).filter((phone) => /^[0-9]{10}$/.test(phone))
    : [];
  return [
    ...Array.from(new Set(emails), (recipient) => ({ channel: "EMAIL", recipient })),
    ...Array.from(new Set(phones), (recipient) => ({ channel: "WHATSAPP", recipient: "91" + recipient })),
  ];
}

export async function renderSlip(booking) {
  const barcode = await bwipjs.toBuffer({ bcid: "code128", text: booking.awbNumber, scale: 2,
    height: 16, padding: 5, backgroundcolor: "FFFFFF" });
  const bar = await sharp(barcode).resize({ width: 620, height: 150, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const meta = await sharp(bar).metadata();
  const escape = (value) => String(value ?? "").slice(0, 65).replace(/[&<>]/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character]);
  const lines = [
    ["Airwaybill", booking.awbNumber],
    ["Courier", booking.courier?.courierName],
    ["Consignor", booking.sender.name],
    ["Consignee", booking.receiver.name],
    ["Destination", booking.receiver.city + " " + booking.receiver.pincode],
    ["Shipment", booking.shipmentType + " · " + booking.pieces + " pcs · " + booking.weightGrams + " g"],
  ];
  const details = lines.map(([label, value], index) =>
    '<text x="42" y="' + (230 + index * 40) + '" fill="#51637f">' + label + '</text>' +
    '<text x="184" y="' + (230 + index * 40) + '" fill="#12223c">' + escape(value) + '</text>').join("");
  const background = Buffer.from('<svg width="720" height="665" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="720" height="665" fill="#fff"/><rect width="720" height="152" fill="#12223c"/>' +
    '<g font-family="Arial,sans-serif"><text x="42" y="65" font-size="32" fill="#fff">Courier booking slip</text>' +
    '<text x="42" y="115" font-size="21" fill="#dce9fb">' + escape(booking.bookingNumber) + '</text>' +
    '<g font-size="17">' + details + '</g></g><path d="M42 455h636" stroke="#dbe5f0"/></svg>');
  return sharp(background).composite([{ input: bar, top: 498, left: Math.floor((720 - meta.width) / 2) }]).png().toBuffer();
}

function configured(channel) {
  if (channel === "EMAIL") return process.env.RESEND_API_KEY && process.env.BOOKING_EMAIL_FROM;
  return process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID &&
    process.env.WHATSAPP_TEMPLATE && process.env.WHATSAPP_GRAPH_VERSION;
}

async function provider(url, headers, body) {
  const response = await fetch(url, { method: "POST", headers, body, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) {
    throw Object.assign(new Error("Provider returned HTTP " + response.status), { definitive: response.status < 500 });
  }
  return response.json();
}

async function send(booking, task) {
  const png = await renderSlip(booking);
  if (task.channel === "EMAIL") {
    const result = await provider("https://api.resend.com/emails", {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "booking-slip/" + task._id,
    }, JSON.stringify({
      from: process.env.BOOKING_EMAIL_FROM,
      to: [task.recipient],
      subject: "Courier booking " + booking.awbNumber,
      text: "Your booking slip is attached.\nAirwaybill: " + booking.awbNumber + "\nDestination: " + booking.receiver.city,
      attachments: [{ filename: "booking-slip.png", content: png.toString("base64") }],
    }));
    return result.id;
  }
  const graph = "https://graph.facebook.com/" + process.env.WHATSAPP_GRAPH_VERSION + "/" + process.env.WHATSAPP_PHONE_NUMBER_ID;
  const bearer = { Authorization: "Bearer " + process.env.WHATSAPP_TOKEN };
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("file", new Blob([png], { type: "image/png" }), "booking-slip.png");
  const media = await provider(graph + "/media", bearer, form);
  const result = await provider(graph + "/messages", { ...bearer, "Content-Type": "application/json" },
    JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual", to: task.recipient, type: "template",
      template: { name: process.env.WHATSAPP_TEMPLATE, language: { code: process.env.WHATSAPP_LANGUAGE || "en" },
        components: [
          { type: "header", parameters: [{ type: "image", image: { id: media.id } }] },
          { type: "body", parameters: [{ type: "text", text: booking.awbNumber }] },
        ],
      },
    }));
  return result.messages?.[0]?.id;
}

async function processOne(Model, channel) {
  const awbField = Model.modelName === "Booking" ? "awb" : "clientAWB";
  const booking = await Model.findOne({ createdAt: { $lt: new Date(Date.now() - 5_000) },
    notifications: { $elemMatch: { channel, status: "QUEUED" } } })
    .select("notifications bookingNumber awbNumber courier sender receiver shipmentType pieces weightGrams " + awbField)
    .populate("courier", "courierName").populate(awbField, "booking bookingId").lean();
  if (!booking) return false;
  const job = booking.notifications.find((item) => item.channel === channel && item.status === "QUEUED");
  const claim = { _id: booking._id, notifications: { $elemMatch: { _id: job._id, status: "QUEUED" } } };
  const change = await Model.updateOne(claim, { $set: {
    "notifications.$.status": "SENDING", "notifications.$.startedAt": new Date(),
  } });
  if (!change.modifiedCount) return false;
  let outcome;
  try {
    const reference = booking[awbField]?.booking ?? booking[awbField]?.bookingId;
    if (String(reference) !== String(booking._id)) throw new Error("AWB allocation requires reconciliation.");
    const providerId = await send(booking, job);
    if (!providerId) throw new Error("Provider acceptance could not be confirmed.");
    outcome = { status: "SENT", providerId };
  } catch (error) {
    outcome = { status: error.definitive ? "FAILED" : "REVIEW", issue: error.message };
  }
  await Model.updateOne({ _id: booking._id, "notifications._id": job._id },
    { $set: Object.fromEntries(Object.entries({ ...outcome, completedAt: new Date() })
      .map(([key, value]) => ["notifications.$." + key, value])) });
  return true;
}

export function startNotificationWorker(models) {
  const channels = ["EMAIL", "WHATSAPP"].filter(configured);
  if (!channels.length) return;
  let running = false;
  async function poll() {
    if (running) return;
    running = true;
    try {
      for (const Model of models) {
        const stale = { status: "SENDING", startedAt: { $lt: new Date(Date.now() - 180_000) } };
        await Model.updateMany({ notifications: { $elemMatch: stale } },
          { $set: { "notifications.$[task].status": "REVIEW", "notifications.$[task].issue": "Interrupted send. Check provider before retrying." } },
          { arrayFilters: [{ "task.status": stale.status, "task.startedAt": stale.startedAt }] });
        for (const channel of channels) {
          let remaining = 8;
          while (remaining-- > 0 && await processOne(Model, channel)) { /* Drain a bounded batch. */ }
        }
      }
    } catch (error) {
      console.error("Booking notification worker:", error.message);
    } finally { running = false; }
  }
  setInterval(poll, 5000).unref();
}
