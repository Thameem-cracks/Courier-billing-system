
import XLSX from "xlsx";

export const MIS_COLUMNS = [
  "AWBNumber",
  "CourierCode",
  "BookingDate",
  "OriginPincode",
  "DestinationPincode",
  "DestinationCity",
  "DestinationState",
  "ShipmentType",
  "ActualWeightGrams",
  "VolumetricWeightGrams",
  "ChargeableWeightGrams",
  "Quantity",
  "ShipmentStatus",
  "DeliveryDate",
  "CourierFreight",
  "CourierFuel",
  "CourierGST",
  "CourierNetAmount",
  "Remarks",
];

export function downloadCourierMisTemplate(req, res) {
  const workbook = XLSX.utils.book_new();

  const example = {
    AWBNumber: "SAMPLE123456",
    CourierCode: "COURIER01",
    BookingDate: "2026-10-11",
    OriginPincode: "600040",
    DestinationPincode: "560001",
    DestinationCity: "Bengaluru",
    DestinationState: "Karnataka",
    ShipmentType: "SURFACE",
    ActualWeightGrams: 1200,
    VolumetricWeightGrams: 1000,
    ChargeableWeightGrams: 1200,
    Quantity: 1,
    ShipmentStatus: "IN_TRANSIT",
    DeliveryDate: "",
    CourierFreight: 100,
    CourierFuel: 10,
    CourierGST: 19.8,
    CourierNetAmount: 129.8,
    Remarks: "",
  };

  const worksheet = XLSX.utils.json_to_sheet(
    [example],
    { header: MIS_COLUMNS }
  );

  worksheet["!cols"] = MIS_COLUMNS.map((column) => ({
    wch: Math.max(18, column.length + 3),
  }));

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    "CourierMIS"
  );

  const instructions = [
    ["Field", "Instruction"],
    ["AWBNumber", "Must match a registered AWB"],
    ["CourierCode", "Must match Courier Master"],
    ["BookingDate", "Use YYYY-MM-DD"],
    ["OriginPincode", "Six-digit Indian PIN code"],
    ["DestinationPincode", "Six-digit Indian PIN code"],
    ["ShipmentType", "Use your configured service code"],
    ["ActualWeightGrams", "Weight in grams"],
    ["VolumetricWeightGrams", "Optional weight in grams"],
    ["ChargeableWeightGrams", "Optional; validate against tariff rules"],
    ["Quantity", "Positive whole number"],
    ["ShipmentStatus", "Use configured shipment status"],
    ["DeliveryDate", "Use YYYY-MM-DD when available"],
    ["CourierFreight", "Courier cost, not client selling tariff"],
    ["CourierNetAmount", "Courier reported cost including charges"],
  ];

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(instructions),
    "Instructions"
  );

  const buffer = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  res.setHeader(
    "Content-Disposition",
    'attachment; filename="Courier_MIS_Template.xlsx"'
  );

  return res.send(buffer);
}
