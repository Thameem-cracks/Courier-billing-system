import Courier from "../models/Courier.js";
import { MIS_COLUMNS } from "../controllers/courierMisTemplateController.js";

export async function getMisMapping(code) {
  const courierCode = String(code || "").trim().toUpperCase();
  if (!courierCode) return null;
  const courier = await Courier.findOne({ courierCode, isActive: true }).select("courierCode misMapping").lean();
  if (!courier) throw new Error("Active courier code not found.");
  return { courierCode, columns: courier.misMapping?.columns || {}, sheet: courier.misMapping?.sheet || "" };
}

export async function saveMisMapping(code, data = {}) {
  const existing = await getMisMapping(code);
  if (!existing) throw new Error("Enter a courier code.");
  const columns = Object.fromEntries(MIS_COLUMNS.filter((key) => key !== "CourierCode")
    .map((key) => [key, String(data.columns?.[key] || "").trim().slice(0, 120)])
    .filter(([, header]) => header));
  const sheet = String(data.sheet || "").trim().slice(0, 31);
  await Courier.updateOne({ courierCode: existing.courierCode }, { $set: { misMapping: { columns, sheet } } });
  return { courierCode: existing.courierCode, columns, sheet };
}
