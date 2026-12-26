import { Router } from "express";
import multer from "multer";
import XLSX from "xlsx";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { createWalkInBooking } from "../controllers/walkInBookingController.js";
import { createCreditBooking } from "../controllers/creditBookingController.js";
import { selectWalkInAWB } from "../controllers/awbSelectionController.js";
import Booking from "../models/Booking.js";
import CreditBooking from "../models/CreditBooking.js";
import Courier from "../models/Courier.js";
import CreditClient from "../models/CreditClient.js";
import ReceiverMaster from "../models/ReceiverMaster.js";

const router = Router();
const LIMIT = 250;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });
const common = ["Import Reference", "Courier Code", "AWB Number", "Receiver Mobile",
  "Receiver Pincode", "Shipment Type", "Mode", "Weight Grams", "Pieces", "Declared Value", "Contents", "WhatsApp Consent"];
const headers = {
  walkin: [...common, "Sender Name", "Sender Mobile", "Sender Email", "Sender Address",
    "Sender Pincode", "Receiver Name", "Receiver Email", "Receiver Address", "Receiver City",
    "Receiver State", "Payment Mode"],
  credit: [...common, "Client Code", "Receiver Address"],
};
const cell = (row, key) => String(row[key] ?? "").trim();
const upper = (row, key) => cell(row, key).toUpperCase();

async function call(handler, user, body) {
  let result;
  await handler({ body, user }, {
    status() { return this; },
    json(value) { result = value; },
  });
  if (!result?.success) throw new Error(result?.message || "Unable to create the booking.");
  return result;
}

router.use(protect, authorize("SUPER_ADMIN", "ADMIN", "MANAGER", "BOOKING_USER"));

router.get("/:kind/template", (req, res) => {
  const columns = headers[req.params.kind];
  if (!Array.isArray(columns)) return res.status(404).json({ message: "Unknown booking type." });
  res.attachment("bulk-" + req.params.kind + ".csv").send(columns.join(",") + "\r\n");
});

router.post("/:kind", upload.single("file"), async (req, res) => {
  const kind = req.params.kind;
  if (!Array.isArray(headers[kind])) return res.status(404).json({ message: "Unknown booking type." });
  if (!req.file || !/\.(xlsx|csv)$/i.test(req.file.originalname)) {
    return res.status(400).json({ message: "Choose an XLSX or CSV file." });
  }

  let rows;
  try {
    const workbook = XLSX.read(req.file.buffer, { type: "buffer", sheetRows: LIMIT + 2,
      sheets: 0, raw: true, cellHTML: false, cellFormula: false });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" });
    if (!grid[0]?.includes("Import Reference") || !grid[0]?.includes("Courier Code")) {
      throw new Error("Use the template for this booking type.");
    }
    if (grid.length > LIMIT + 1 || (sheet["!fullref"] && XLSX.utils.decode_range(sheet["!fullref"]).e.r > LIMIT)) {
      throw new Error("Split the workbook into files of at most " + LIMIT + " rows.");
    }
    rows = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: "" });
    if (!rows.length) throw new Error("The first sheet has no booking rows.");
  } catch (error) {
    return res.status(400).json({ message: error.message || "Unable to read this file." });
  }

  const isCredit = kind === "credit";
  const Model = isCredit ? CreditBooking : Booking;
  const results = [];
  const seen = new Set();
  for (const row of rows) {
    const reference = cell(row, "Import Reference");
    const line = row.__rowNum__ + 1;
    const repeated = seen.has(reference);
    try {
      if (!/^[a-z\d._-]{1,80}$/i.test(reference)) throw new Error("Enter a unique import reference of up to 80 characters.");
      if (repeated) throw new Error("Duplicate import reference in this file.");
      seen.add(reference);
      const booking = await Model.findOne({ importReference: reference }).select("awbNumber").lean();
      if (booking) {
        results.push({ line, reference, status: "EXISTS", awb: booking.awbNumber });
        continue;
      }

      const courier = await Courier.findOne({ courierCode: upper(row, "Courier Code"), isActive: true }).select("_id").lean();
      if (!courier) throw new Error("Active courier code not found.");
      const body = {
        courier: String(courier._id),
        shipmentType: upper(row, "Shipment Type"),
        mode: upper(row, "Mode"),
        weightGrams: cell(row, "Weight Grams"),
        pieces: cell(row, "Pieces") || 1,
        declaredValue: cell(row, "Declared Value") || 0,
        whatsappConsent: upper(row, "WhatsApp Consent") === "YES",
      };
      const awbNumber = cell(row, "AWB Number");
      const user = req.user;
      const importReference = reference;
      let saved;
      if (isCredit) {
        const client = await CreditClient.findOne({ clientCode: upper(row, "Client Code"), status: "ACTIVE" }).select("_id").lean();
        const receiver = await ReceiverMaster.findOne({ mobile: cell(row, "Receiver Mobile"), status: "ACTIVE" }).lean();
        const matching = receiver?.addresses.filter((address) =>
          address.pincode === cell(row, "Receiver Pincode") &&
          (!cell(row, "Receiver Address") || address.address.toLowerCase() === cell(row, "Receiver Address").toLowerCase()));
        if (!client || matching?.length !== 1) throw new Error("Use an active client code and a saved receiver with exactly one matching address.");
        const address = matching[0];
        saved = await call((req, res) => createCreditBooking(req, res, importReference), user, {
          ...body, client: String(client._id), receiverId: String(receiver._id),
          receiverAddressId: String(address._id), destination: address.city,
          contents: cell(row, "Contents"), awbMode: awbNumber ? "MANUAL" : "AUTO", awbNumber,
        });
      } else {
        const { data } = await call(selectWalkInAWB, user, { ...body, awbNumber, method: awbNumber ? "MANUAL" : "AUTO" });
        saved = await call((req, res) => createWalkInBooking(req, res, importReference), user, {
          ...body, awbId: String(data.awbId),
          sender: Object.fromEntries(["Name", "Mobile", "Email", "Address", "Pincode"].map((key) => [key.toLowerCase(), cell(row, "Sender " + key)])),
          receiver: Object.fromEntries(["Name", "Mobile", "Email", "Address", "City", "State", "Pincode"].map((key) => [key.toLowerCase(), cell(row, "Receiver " + key)])),
          description: cell(row, "Contents"), paymentMode: upper(row, "Payment Mode") || "CASH",
        });
      }
      results.push({ line, reference, status: "CREATED", awb: saved.booking.awbNumber });
    } catch (error) {
      const existing = seen.has(reference) && !repeated
        ? await Model.findOne({ importReference: reference }).select("awbNumber").lean() : null;
      results.push(existing
        ? { line, reference, status: "EXISTS", awb: existing.awbNumber }
        : { line, reference, status: "ERROR", message: error.message });
    }
  }
  res.json({ results });
});

export default router;
