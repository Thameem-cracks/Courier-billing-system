import DeclarationCopy from "./DeclarationCopy";

import { useEffect, useState } from "react";
import Barcode from "react-barcode";
import { ArrowLeft, Printer } from "lucide-react";
import { companyConfig } from "../../config/companyConfig";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const courierName = (courier) => {
  if (!courier) return "-";
  if (typeof courier === "string") return courier;

  return (
    courier.courierName ||
    courier.name ||
    courier.companyName ||
    "-"
  );
};

function AddressBlock({ title, person }) {
  const location = [
    person?.city,
    person?.state,
    person?.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="print-address">
      <h3 className="mb-2 border-b border-slate-300 pb-1 text-xs font-bold uppercase">
        {title}
      </h3>

      <p className="font-bold">
        {person?.name || "-"}
      </p>

      <p className="mt-1 whitespace-pre-wrap">
        {person?.address || "-"}
      </p>

      {location && <p>{location}</p>}

      <p className="mt-1">
        Mobile: {person?.mobile || "-"}
      </p>

      {person?.email && (
        <p>Email: {person.email}</p>
      )}
    </div>
  );
}

function InfoCell({ label, value }) {
  return (
    <div className="border-b border-r border-slate-200 p-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-1 break-words text-xs font-semibold text-slate-900">
        {value === null ||
        value === undefined ||
        value === ""
          ? "-"
          : value}
      </p>
    </div>
  );
}

function CompanyHeader() {
  return (
    <div className="border-b-2 border-slate-800 pb-4">
      <div className="flex items-start gap-4">
        <img
          src={companyConfig.logoUrl}
          alt="Company Logo"
          className="h-20 w-20 shrink-0 object-contain"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />

        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold uppercase leading-tight text-slate-900">
            {companyConfig.companyName}
          </h1>

          <p className="mt-1 text-xs text-slate-600">
            {companyConfig.tagline}
          </p>

          <p className="mt-2 text-xs font-bold">
            {companyConfig.branchName}
          </p>

          <p className="text-xs">
            {companyConfig.address}
          </p>

          <p className="text-xs">
            {[
              companyConfig.city,
              companyConfig.state,
              companyConfig.pincode,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>

          {companyConfig.mobile && (
            <p className="text-xs">
              Phone: {companyConfig.mobile}
            </p>
          )}

          {companyConfig.email && (
            <p className="text-xs">
              Email: {companyConfig.email}
            </p>
          )}
        </div>
      </div>

      {(companyConfig.gstin || companyConfig.pan) && (
        <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-2 text-xs">
          <span>
            {companyConfig.gstin
              ? `GSTIN: ${companyConfig.gstin}`
              : ""}
          </span>

          <span>
            {companyConfig.pan
              ? `PAN: ${companyConfig.pan}`
              : ""}
          </span>
        </div>
      )}

      <div className="mt-4 border-y border-slate-300 bg-slate-100 py-2 text-center">
        <h2 className="text-base font-extrabold tracking-wide">
          COURIER BOOKING RECEIPT
        </h2>

        <p className="mt-0.5 text-[10px]">
          CUSTOMER COPY
        </p>
      </div>
    </div>
  );
}

function Receipt({ booking }) {
  const sender = booking.sender || {};
  const receiver = booking.receiver || {};
  const charges = booking.charges || {};

  const freight =
    charges.baseRate ??
    charges.freight ??
    0;

  const total = charges.totalAmount ?? 0;

  return (
    <div className="receipt-content">
      <CompanyHeader />

      {/* BOOKING IDENTIFICATION */}
      <div className="mt-4 grid grid-cols-2 border-l border-t border-slate-200 sm:grid-cols-4">
        <InfoCell
          label="Booking Number"
          value={booking.bookingNumber}
        />

        <InfoCell
          label="Booking Date"
          value={formatDate(
            booking.bookingDate ||
              booking.createdAt
          )}
        />

        <InfoCell
          label="AWB Number"
          value={booking.awbNumber}
        />

        <InfoCell
          label="Courier"
          value={courierName(
            booking.courier
          )}
        />
      </div>

      {/* AWB BARCODE */}
      {booking.awbNumber && (
        <div className="my-4 flex flex-col items-center justify-center">
          <Barcode
            value={String(booking.awbNumber)}
            format="CODE128"
            width={1.45}
            height={43}
            fontSize={12}
            margin={0}
            displayValue
          />
        </div>
      )}

      {/* ADDRESSES */}
      <div className="grid grid-cols-2 gap-4 border-y border-slate-300 py-4">
        <AddressBlock
          title="Sender / From"
          person={sender}
        />

        <AddressBlock
          title="Receiver / To"
          person={receiver}
        />
      </div>

      {/* SHIPMENT */}
      <h3 className="mt-5 mb-2 text-sm font-bold text-slate-900">
        Shipment Information
      </h3>

      <table className="print-table">
        <tbody>
          <tr>
            <th>Shipment Type</th>
            <td>{booking.shipmentType || "-"}</td>
            <th>Mode</th>
            <td>{booking.mode || "-"}</td>
          </tr>

          <tr>
            <th>Weight</th>
            <td>{booking.weightGrams ?? 0} g</td>
            <th>Pieces</th>
            <td>{booking.pieces ?? 1}</td>
          </tr>

          <tr>
            <th>Declared Value</th>
            <td>{money(booking.declaredValue)}</td>
            <th>Payment Mode</th>
            <td>{booking.paymentMode || "-"}</td>
          </tr>

          <tr>
            <th>Booking Type</th>
            <td>{booking.bookingType || "-"}</td>
            <th>Status</th>
            <td>{booking.status || "-"}</td>
          </tr>
        </tbody>
      </table>

      {booking.description && (
        <p className="mt-3 text-xs">
          <strong>Description:</strong>{" "}
          {booking.description}
        </p>
      )}

      {/* CHARGES */}
      <h3 className="mt-5 mb-2 text-sm font-bold text-slate-900">
        Booking Charges
      </h3>

      <table className="print-table">
        <tbody>
          <tr>
            <th>Freight Charges</th>
            <td className="text-right">
              {money(freight)}
            </td>
          </tr>

          <tr>
            <th>Fuel Surcharge</th>
            <td className="text-right">
              {money(charges.fuelSurcharge)}
            </td>
          </tr>

          <tr>
            <th>Other Charges</th>
            <td className="text-right">
              {money(charges.otherCharges)}
            </td>
          </tr>

          <tr>
            <th>GST</th>
            <td className="text-right">
              {money(charges.gstAmount)}
            </td>
          </tr>

          <tr className="bg-slate-100 font-bold">
            <th className="text-sm">
              TOTAL AMOUNT
            </th>
            <td className="text-right text-base">
              {money(total)}
            </td>
          </tr>
        </tbody>
      </table>

      {booking.remarks && (
        <div className="mt-4 text-xs">
          <strong>Remarks:</strong>{" "}
          {booking.remarks}
        </div>
      )}

      {/* CUSTOMER DECLARATION */}
      <div className="mt-6 border border-slate-300 p-3">
        <h3 className="mb-2 text-xs font-bold">
          Customer Declaration
        </h3>

        <p className="text-[11px] leading-relaxed">
          {companyConfig.declaration}
        </p>
      </div>

      {/* SIGNATURES */}
      <div className="mt-14 grid grid-cols-2 gap-12 text-center">
        <div className="border-t border-slate-600 pt-2 text-xs">
          Customer Signature
        </div>

        <div className="border-t border-slate-600 pt-2 text-xs">
          Authorized Signature
        </div>
      </div>

      {/* FOOTER */}
      <div className="mt-8 border-t border-slate-300 pt-3 text-center">
        <p className="text-xs font-semibold">
          Thank you for choosing{" "}
          {companyConfig.companyName}
        </p>

        <p className="mt-1 text-[10px] text-slate-500">
          Computer-generated booking receipt.
          Please retain this copy for your records.
        </p>
      </div>
    </div>
  );
}

function ShippingLabel({ booking }) {
  const sender = booking.sender || {};
  const receiver = booking.receiver || {};

  return (
    <div className="label-content">
      {/* COURIER HEADER */}
      <div className="border-b-2 border-black pb-2 text-center">
        <h1 className="text-lg font-extrabold uppercase">
          {courierName(booking.courier)}
        </h1>

        <p className="text-[10px] font-semibold uppercase tracking-wide">
          Courier Shipping Label
        </p>
      </div>

      {/* BARCODE */}
      <div className="my-3 flex justify-center overflow-hidden">
        {booking.awbNumber ? (
          <Barcode
            value={String(booking.awbNumber)}
            format="CODE128"
            width={1.2}
            height={49}
            fontSize={12}
            margin={0}
            displayValue
          />
        ) : (
          <p className="text-sm font-bold">
            AWB NOT AVAILABLE
          </p>
        )}
      </div>

      {/* RECEIVER */}
      <div className="border-2 border-black p-3">
        <AddressBlock
          title="To / Receiver"
          person={receiver}
        />
      </div>

      {/* SENDER */}
      <div className="mt-3 border border-black p-3">
        <AddressBlock
          title="From / Sender"
          person={sender}
        />
      </div>

      {/* DESTINATION */}
      <div className="mt-3 grid grid-cols-2 border-l-2 border-t-2 border-black text-xs">
        <div className="border-b-2 border-r-2 border-black p-2">
          <p className="text-[10px] font-bold">
            DESTINATION
          </p>

          <p className="mt-1 font-extrabold uppercase">
            {receiver.city || "-"}
          </p>
        </div>

        <div className="border-b-2 border-r-2 border-black p-2">
          <p className="text-[10px] font-bold">
            PINCODE
          </p>

          <p className="mt-1 text-base font-extrabold">
            {receiver.pincode || "-"}
          </p>
        </div>

        <div className="border-b-2 border-r-2 border-black p-2">
          <p className="text-[10px] font-bold">
            WEIGHT
          </p>

          <p className="mt-1 font-bold">
            {booking.weightGrams ?? 0} g
          </p>
        </div>

        <div className="border-b-2 border-r-2 border-black p-2">
          <p className="text-[10px] font-bold">
            PIECES / MODE
          </p>

          <p className="mt-1 font-bold">
            {booking.pieces ?? 1} /{" "}
            {booking.mode || "-"}
          </p>
        </div>
      </div>

      <div className="mt-3 flex justify-between gap-2 text-[10px]">
        <span>
          {booking.shipmentType || "-"}
        </span>

        <span>
          {formatDate(
            booking.bookingDate ||
              booking.createdAt
          )}
        </span>
      </div>

      <p className="mt-4 text-center text-[10px] font-semibold">
        HANDLE WITH CARE
      </p>
    </div>
  );
}

// ======================================================
// MAIN PRINT COMPONENT
// ======================================================

export default function BookingPrint({
  booking,
  type = "receipt",
  onClose,
}) {
  const [printType, setPrintType] = useState(type);
  const isLabel = printType === "label";

  useEffect(() => {
    const style = document.createElement("style");

    style.textContent = `
      @media screen {
        #booking-print-area {
          color: #111827;
          background: #ffffff;
          font-family: Arial, sans-serif;
        }
      }

      #booking-print-area .print-address {
        font-size: 11px;
        line-height: 1.6;
        overflow-wrap: anywhere;
      }

      #booking-print-area .print-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11px;
      }

      #booking-print-area .print-table th,
      #booking-print-area .print-table td {
        border: 1px solid #cbd5e1;
        padding: 7px 9px;
        text-align: left;
      }

      #booking-print-area .print-table th {
        font-weight: 600;
      }

      #booking-print-area .print-table td.text-right {
        text-align: right;
      }

      @media print {
        @page {
          size: ${isLabel ? "100mm 150mm" : "A4 portrait"};
          margin: ${isLabel ? "3mm" : "10mm"};
        }

        html,
        body {
          margin: 0 !important;
          padding: 0 !important;
        }

        body * {
          visibility: hidden !important;
        }

        #booking-print-area,
        #booking-print-area * {
          visibility: visible !important;
        }

        #booking-print-area {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
          min-height: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
          border: none !important;
          box-shadow: none !important;
          overflow: visible !important;
          color: #111827 !important;
          background: white !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .print-toolbar {
          display: none !important;
        }

        #booking-print-area .print-table tr {
          break-inside: avoid;
          page-break-inside: avoid;
        }

        #booking-print-area .print-address {
          overflow-wrap: anywhere;
        }
      }
    `;

    document.head.appendChild(style);

    return () => {
      style.remove();
    };
  }, [isLabel]);

  if (!booking) return null;

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-100 p-3 md:p-8">
      {/* TOOLBAR */}
      <div className="print-toolbar mx-auto mb-5 flex max-w-4xl flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={17} />
          Back to Booking Register
        </button>

        <label className="text-sm font-medium">Print format
          <select value={printType} onChange={(event) => setPrintType(event.target.value)} className="ml-2 rounded-lg border bg-white p-2">
            <option value="receipt">A4 receipt</option><option value="label">Postcard AWB label</option>
            <option value="declaration">Declaration</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Printer size={17} />
          Print{" "}
          {printType === "declaration" ? "Declaration" : isLabel ? "Shipping Label" : "Booking Receipt"}
        </button>
      </div>

      {/* PRINT AREA */}
      <div
        id="booking-print-area"
        className={`mx-auto bg-white shadow-xl ${
          isLabel
            ? "w-[100mm] min-h-[150mm] p-[4mm]"
            : "w-full max-w-[210mm] min-h-[297mm] p-8"
        }`}
      >
        {isLabel ? (
          <ShippingLabel booking={booking} />
        ) : (
          printType === "declaration" ? <DeclarationCopy booking={booking} /> : <Receipt booking={booking} />
        )}
      </div>
    </div>
  );
}
