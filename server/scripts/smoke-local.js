import "dotenv/config";
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import XLSX from "xlsx";
import sharp from "sharp";
import { renderSlip } from "../src/services/bookingNotifications.js";

const base = process.env.SMOKE_API_URL ?? "http://127.0.0.1:5000/api";
const host = new URL(base).hostname;
if (!["127.0.0.1", "localhost"].includes(host)) throw new Error("Use a local test server.");
const health = await fetch(base + "/health").then((r) => r.json());
assert.equal(health.database.status, "CONNECTED");
assert.equal(health.database.name, "courier_local", "Smoke tests write synthetic records only to courier_local");
const id = randomUUID().slice(0, 8).toUpperCase();
const validMobile = () => "9" + randomInt(100_000_000, 999_999_999);
let token;
async function send(path, body, { method = body === undefined ? "GET" : "POST", status = 200, auth = token } = {}) {
  const multipart = body instanceof FormData;
  const response = await fetch(base + path, { method, headers: {
    ...(auth && { Authorization: "Bearer " + auth }),
    ...(body !== undefined && !multipart && { "Content-Type": "application/json" }),
  }, body: multipart ? body : body === undefined ? undefined : JSON.stringify(body) });
  const raw = await response.text();
  assert.equal(response.status, status, path + " " + raw.slice(0, 900));
  return raw ? JSON.parse(raw) : {};
}

const staff = { name: "Local Booking User", email: "local-" + id + "@courier.test",
  mobile: validMobile(), password: "CourierDemo!2026" };
const registration = await send("/auth/register", { ...staff, confirmPassword: staff.password }, { status: 201 });
const mobileLogin = { login: staff.email, password: staff.password, platform: "MOBILE" };
await send("/auth/login", mobileLogin, { status: 403 });
token = (await send("/auth/login", { login: process.env.SUPER_ADMIN_EMAIL, password: process.env.SUPER_ADMIN_PASSWORD })).token;
await send("/admin/users/" + registration.user.id + "/approve", { role: "BOOKING_USER" }, { method: "PATCH" });
const operator = (await send("/auth/login", mobileLogin)).token;
await send("/admin/users", undefined, { status: 403, auth: operator });
assert.equal((await send("/auth/me", undefined, { auth: operator })).user.lastLoginPlatform, "MOBILE");
console.log("PASS approval gate, staff role, mobile login and profile");

const courierCode = "DEMO" + id;
const { courier } = await send("/couriers", { courierCode, courierName: "Demo Express " + id }, { status: 201 });
const logo = await sharp({ create: { width: 120, height: 60, channels: 3, background: "#184dba" } }).png().toBuffer();
const logoUpload = new FormData();
logoUpload.append("logo", new Blob([logo], { type: "image/png" }), "demo.png");
assert.match((await send("/couriers/" + courier._id + "/logo", logoUpload, { method: "PATCH" })).logo.url, /^data:image\/webp/);
const common = { courier: courier._id, destination: "BENGALURU", shipmentType: "DOCUMENT", mode: "AIR" };
await send("/walk-in-tariffs", { ...common, tariffName: "Demo document tariff", startingWeight: 1,
  endingWeight: 2000, baseRate: 100, gstPercent: 18, effectiveFrom: "2020-01-01" }, { status: 201 });
assert.equal((await send("/couriers", undefined, { auth: operator })).couriers.some((item) => item._id === courier._id), true);
const quote = await send("/tariff-calculator/calculate", { ...common, shipmentWeight: 500 }, { auth: operator });
assert.equal(quote.charges.totalAmount, 118);
for (const suffix of ["01", "02", "03"]) {
  await send("/courier-awbs", { courier: courier._id, awbNumber: id + suffix, awbType: "WALK_IN" }, { status: 201 });
}
const selection = await send("/awb-selection/select", { ...common, method: "AUTO" }, { auth: operator });
const sender = { name: "Demo Consignor", mobile: validMobile(), email: "sender@courier.test", address: "Demo Road", pincode: "600040" };
const receiver = { name: "Demo Consignee", mobile: validMobile(), email: "receiver@courier.test",
  address: "Demo Avenue", city: "Bengaluru", state: "Karnataka", pincode: "560001" };
const payload = { ...common, awbId: selection.data.awbId, sender, receiver, weightGrams: 500, cashReceived: true };
const attempts = await Promise.all([1, 2].map(async () => {
  const response = await fetch(base + "/walk-in-bookings", { method: "POST", body: JSON.stringify(payload),
    headers: { Authorization: "Bearer " + operator, "Content-Type": "application/json" } });
  return { status: response.status, result: await response.json() };
}));
assert.deepEqual(attempts.map((item) => item.status).sort(), [201, 409]);
const saved = attempts.find((item) => item.status === 201).result.booking;
assert.equal(saved.charges.totalAmount, 118);
assert.equal(saved.paymentStatus, "PAID");
assert.equal(saved.notifications, undefined);
const history = await send("/walk-in-bookings/sender-history/" + sender.mobile, undefined, { auth: operator });
assert.equal(history.sender.name, sender.name);
assert.equal(history.recentReceivers[0].email, receiver.email);
const image = await renderSlip({ ...saved, courier });
assert.equal((await sharp(image).metadata()).format, "png");
console.log("PASS courier/logo, tariff, atomic AWB claim, sender lookup and barcode slip");

const credit = await send("/credit-clients", { clientCode: "CLI" + id, companyName: "Demo Client " + id,
  contactPerson: "Demo Contact", mobile: sender.mobile, email: sender.email,
  billingAddress: sender.address, city: "Chennai", state: "Tamil Nadu", pincode: sender.pincode }, { status: 201 });
const client = credit.client?._id || credit.data?._id;
assert.ok(client);
await send("/credit-client-tariffs", { ...common, client, minWeight: 1, maxWeight: 2000, rate: 200, gstPercent: 18 }, { status: 201 });
const creditAWB = "C" + id + "01";
await send("/client-awbs/allocate", { client, courier: courier._id, awbNumbers: [creditAWB] }, { status: 201 });
await send("/receivers", { receiverName: receiver.name, mobile: receiver.mobile,
  email: receiver.email, address: receiver }, { status: 201, auth: operator });

function upload(csv, name = "booking.csv", extras = {}) {
  const form = new FormData();
  form.append("file", new Blob([csv]), name);
  for (const [key, value] of Object.entries(extras)) form.append(key, value);
  return form;
}
const walkRows = [
  ["Import Reference", "Courier Code", "Receiver Mobile", "Receiver Pincode", "Shipment Type", "Mode",
    "Weight Grams", "Sender Name", "Sender Mobile", "Sender Address", "Sender Pincode",
    "Receiver Name", "Receiver Address", "Receiver City"],
  ["W" + id, courierCode, receiver.mobile, receiver.pincode, "DOCUMENT", "AIR", 500, sender.name, sender.mobile,
    sender.address, sender.pincode, receiver.name, receiver.address, receiver.city],
  ["ERR" + id, "MISSING", receiver.mobile, receiver.pincode, "DOCUMENT", "AIR", 500],
].map((row) => row.join(",")).join("\n");
const walkFirst = await send("/bulk-bookings/walkin", upload(walkRows), { auth: operator });
assert.deepEqual(walkFirst.results.map((item) => item.status), ["CREATED", "ERROR"]);
const walkRetry = await send("/bulk-bookings/walkin", upload(walkRows), { auth: operator });
assert.deepEqual(walkRetry.results.map((item) => item.status), ["EXISTS", "ERROR"]);
const creditRows = [
  ["Import Reference", "Courier Code", "AWB Number", "Receiver Mobile", "Receiver Pincode",
    "Shipment Type", "Mode", "Weight Grams", "Client Code"],
  ["C" + id, courierCode, creditAWB, receiver.mobile, receiver.pincode, "DOCUMENT", "AIR", 500, "CLI" + id],
].map((row) => row.join(",")).join("\n");
const creditBatch = await send("/bulk-bookings/credit", upload(creditRows), { auth: operator });
assert.equal(creditBatch.results[0].status, "CREATED", JSON.stringify(creditBatch));
assert.equal(creditBatch.results[0].awb, creditAWB);
console.log("PASS walk-in and credit bulk booking, manual AWB and retry protection");

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
await send("/courier-mis/mappings/" + courierCode, { columns: { AWBNumber: "Tracking ID", DestinationCity: "Delivery City" } }, { method: "PUT" });
const workbook = XLSX.utils.book_new();
const rows = [
  ["Tracking ID", "BookingDate", "OriginPincode", "DestinationPincode", "Delivery City", "DestinationState",
    "ShipmentType", "ActualWeightGrams", "Quantity", "ShipmentStatus"],
  [creditAWB, today, sender.pincode, receiver.pincode, receiver.city, receiver.state, "DOCUMENT", 500, 1, "DELIVERED"],
];
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "CarrierReport");
const misFile = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
const uploadMis = () => upload(misFile, "carrier.xlsx", { courierCode });
await send("/courier-mis/preview", uploadMis());
const automaticMis = uploadMis();
automaticMis.append("autoBilling", "true");
const imported = await send("/courier-mis/import", automaticMis, { status: 201 });
assert.equal(imported.workflowError, undefined, JSON.stringify(imported.workflow));
assert.equal(imported.workflow.matching.counts.matched, 1);
assert.equal(imported.workflow.tariff.counts.ready, 1);
const drafts = imported.workflow.invoice;
assert.equal(drafts.generated[0].grandTotal, 236);
assert.equal(drafts.generated[0].invoiceStatus, "DRAFT");
await send("/courier-mis/import", uploadMis(), { status: 409 });
const dashboard = await send("/dashboard");
assert.ok(dashboard.walkInBookings >= 2 && dashboard.creditBookings >= 1);
await send("/payments/razorpay/webhook", {}, { status: 503, auth: "" });
console.log("PASS mapped MIS, monthly draft invoice, duplicate rejection and dashboard totals");
