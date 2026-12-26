import { getMisMapping } from "../services/misMapping.js";

import crypto from "crypto";
import XLSX from "xlsx";
import CourierMisBatch from "../models/CourierMisBatch.js";
import CourierMisShipment from "../models/CourierMisShipment.js";
import { MIS_COLUMNS } from "./courierMisTemplateController.js";

const required = [
  "AWBNumber",
  "CourierCode",
  "BookingDate",
  "OriginPincode",
  "DestinationPincode",
  "DestinationCity",
  "DestinationState",
  "ShipmentType",
  "ActualWeightGrams",
  "Quantity",
  "ShipmentStatus",
];

const optionalNumbers = [
  "VolumetricWeightGrams",
  "ChargeableWeightGrams",
  "CourierFreight",
  "CourierFuel",
  "CourierGST",
  "CourierNetAmount",
];

function parseDate(value) {
  if (!value) return null;

  const text = String(value).trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return null;
  }

  const date = new Date(`${text}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== text
  ) {
    return null;
  }

  return date;
}

function parseWorkbook(buffer, mapping) {
  const maxRows = 5000;
  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: false,
    raw: true,
    sheetRows: maxRows + 2,
    cellFormula: false,
    cellHTML: false,
  });

  const sheetName = mapping ? mapping.sheet || workbook.SheetNames[0] : "CourierMIS";
  const sheet = workbook.Sheets[sheetName];

  if (!sheet) {
    throw new Error(
      "Worksheet " + sheetName + " was not found."
    );
  }

  const range = sheet["!fullref"] || sheet["!ref"];
  if (range && XLSX.utils.decode_range(range).e.r > maxRows) {
    throw new Error("A MIS upload supports up to 5,000 shipment rows.");
  }
  const [headers, ...data] = XLSX.utils.sheet_to_json(sheet, {
    header: 1, defval: "", raw: false, blankrows: false, dateNF: "yyyy-mm-dd",
  });
  const positions = new Map((headers || []).map((header, index) => [String(header).trim().toUpperCase(), index]));
  const source = (field) => (mapping?.columns?.[field] || field).toUpperCase();
  const missing = required.filter((field) => !(mapping && field === "CourierCode") && !positions.has(source(field)));
  if (missing.length) throw new Error("Missing required MIS columns: " + missing.join(", "));
  return data.map((values) => Object.fromEntries(MIS_COLUMNS.map((field) =>
    [field, field === "CourierCode" && mapping ? mapping.courierCode : values[positions.get(source(field))] ?? ""])));
}

function validateRow(row, rowNumber) {
  const errors = [];

  for (const field of required) {
    if (String(row[field] ?? "").trim() === "") {
      errors.push(`${field} is required.`);
    }
  }

  const awbNumber = String(
    row.AWBNumber || ""
  ).trim().toUpperCase();

  const courierCode = String(
    row.CourierCode || ""
  ).trim().toUpperCase();

  const bookingDate = parseDate(row.BookingDate);

  if (row.BookingDate && !bookingDate) {
    errors.push("BookingDate must be YYYY-MM-DD.");
  }

  const deliveryDate = row.DeliveryDate
    ? parseDate(row.DeliveryDate)
    : null;

  if (row.DeliveryDate && !deliveryDate) {
    errors.push("DeliveryDate must be YYYY-MM-DD.");
  }

  for (const field of [
    "OriginPincode",
    "DestinationPincode",
  ]) {
    if (
      row[field] &&
      !/^\d{6}$/.test(String(row[field]).trim())
    ) {
      errors.push(`${field} must be six digits.`);
    }
  }

  const actualWeight = Number(row.ActualWeightGrams);
  const quantity = Number(row.Quantity);

  if (
    row.ActualWeightGrams !== "" &&
    (!Number.isFinite(actualWeight) || actualWeight <= 0)
  ) {
    errors.push("ActualWeightGrams must be positive.");
  }

  if (
    row.Quantity !== "" &&
    (!Number.isInteger(quantity) || quantity <= 0)
  ) {
    errors.push("Quantity must be a positive integer.");
  }

  for (const field of optionalNumbers) {
    if (String(row[field] ?? "").trim() === "") continue;

    const value = Number(row[field]);

    if (!Number.isFinite(value) || value < 0) {
      errors.push(`${field} must be a non-negative number.`);
    }
  }

  return {
    rowNumber,
    awbNumber,
    courierCode,
    errors,
    data: {
      courierCode,
      awbNumber,
      bookingDate,
      originPincode: String(row.OriginPincode || "").trim(),
      destinationPincode: String(
        row.DestinationPincode || ""
      ).trim(),
      destinationCity: String(
        row.DestinationCity || ""
      ).trim(),
      destinationState: String(
        row.DestinationState || ""
      ).trim(),
      shipmentType: String(
        row.ShipmentType || ""
      ).trim().toUpperCase(),
      actualWeightGrams: actualWeight,
      volumetricWeightGrams:
        Number(row.VolumetricWeightGrams || 0),
      chargeableWeightGrams:
        Number(row.ChargeableWeightGrams || 0),
      quantity,
      shipmentStatus: String(
        row.ShipmentStatus || ""
      ).trim().toUpperCase(),
      deliveryDate,
      courierFreight: Number(row.CourierFreight || 0),
      courierFuel: Number(row.CourierFuel || 0),
      courierGST: Number(row.CourierGST || 0),
      courierNetAmount:
        Number(row.CourierNetAmount || 0),
      remarks: String(row.Remarks || ""),
    },
  };
}

export const previewCourierMis = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Select an Excel or CSV file.",
      });
    }

    let mapping, rows;
    try {
      mapping = await getMisMapping(req.body?.courierCode);
      rows = parseWorkbook(req.file.buffer, mapping);
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (!rows.length) {
      return res.status(400).json({
        success: false,
        message: "No shipment rows found.",
      });
    }

    const validated = rows.map((row, index) =>
      validateRow(row, index + 2)
    );

    const seen = new Set();

    for (const item of validated) {
      const key = `${item.courierCode}|${item.awbNumber}`;

      if (seen.has(key)) {
        item.errors.push("Duplicate AWB within uploaded file.");
      }

      seen.add(key);
    }

    return res.json({
      success: true,
      totalRows: validated.length,
      validRows: validated.filter(
        (item) => item.errors.length === 0
      ).length,
      errorRows: validated.filter(
        (item) => item.errors.length > 0
      ).length,
      preview: validated.slice(0, 100),
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

export const importCourierMis = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Select an MIS file.",
      });
    }

    let mapping, rows;
    try {
      mapping = await getMisMapping(req.body?.courierCode);
      rows = parseWorkbook(req.file.buffer, mapping);
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (!rows.length) {
      return res.status(400).json({
        success: false,
        message: "No shipment rows found.",
      });
    }

    const validated = rows.map((row, index) =>
      validateRow(row, index + 2)
    );

    const seen = new Set();

    for (const item of validated) {
      const key = `${item.courierCode}|${item.awbNumber}`;

      if (seen.has(key)) {
        item.errors.push("Duplicate AWB within file.");
      }

      seen.add(key);
    }

    const errors = validated
      .filter((item) => item.errors.length)
      .map((item) => ({
        rowNumber: item.rowNumber,
        awbNumber: item.awbNumber,
        message: item.errors.join(" "),
      }));

    // Do not partially accept a structurally invalid file.
    if (errors.length) {
      return res.status(422).json({
        success: false,
        message:
          "MIS validation failed. Correct the rows and upload again.",
        totalRows: validated.length,
        errors,
      });
    }

    const months = new Set(validated.map((item) => item.data.bookingDate.toISOString().slice(0, 7)));
    if (months.size !== 1) return res.status(422).json({ success: false, message: "Upload one booking month per MIS file." });
    const month = [...months][0];

    const fileHash = crypto
      .createHash("sha256")
      .update(req.file.buffer)
      .update(mapping?.courierCode || "")
      .digest("hex");

    const existing = await CourierMisBatch.findOne({
      fileHash,
    }).lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This exact MIS file was uploaded previously.",
        batchId: existing._id,
        status: existing.status,
      });
    }

    const batch = await CourierMisBatch.create({
      fileName: req.file.originalname,
      fileHash,
      billingMonth: month,
      uploadedBy: req.user._id,
      status: "PROCESSING",
      totalRows: validated.length,
      validRows: validated.length,
    });

    const operations = validated.map((item) => ({
      updateOne: {
        filter: {
          courierCode: item.courierCode,
          awbNumber: item.awbNumber,
        },
        update: {
          $setOnInsert: {
            ...item.data,
            batch: batch._id,
            billingStatus: "PENDING",
          },
        },
        upsert: true,
      },
    }));

    let inserted = 0;

    try {
      const result = await CourierMisShipment.bulkWrite(
        operations,
        { ordered: false }
      );

      inserted = result.upsertedCount || 0;
    } catch (error) {
      // A bulk write may partially succeed.
      // Count persisted records before returning a status.
      inserted = await CourierMisShipment.countDocuments({
        batch: batch._id,
      });

      await CourierMisBatch.findByIdAndUpdate(batch._id, {
        status: "NEEDS_REVIEW",
        validRows: inserted,
        duplicateRows: validated.length - inserted,
        errorRows: 1,
        errors: [
          {
            rowNumber: 0,
            message: error.message,
          },
        ],
      });

      return res.status(503).json({
        success: false,
        message:
          "Import needs reconciliation. Do not assume all rows were saved.",
        batchId: batch._id,
      });
    }

    const duplicates = validated.length - inserted;

    await CourierMisBatch.findByIdAndUpdate(batch._id, {
      status: "NEEDS_REVIEW",
      validRows: inserted,
      duplicateRows: duplicates,
      completedAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message:
        "MIS rows imported. AWB matching and tariff validation are pending.",
      batchId: batch._id,
      totalRows: validated.length,
      importedRows: inserted,
      duplicateRows: duplicates,
      billingStatus: "NEEDS_REVIEW",
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "This MIS file already has an import in progress." });
    console.error("Courier MIS Import:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
