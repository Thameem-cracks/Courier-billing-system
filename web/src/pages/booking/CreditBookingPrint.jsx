import DeclarationCopy from "./DeclarationCopy";

import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import JsBarcode from "jsbarcode";
import {
  ArrowLeft,
  Printer,
  FileText,
  Tag,
  Loader2,
} from "lucide-react";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

function Barcode({ value }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current || !value) return;

    try {
      JsBarcode(ref.current, String(value), {
        format: "CODE128",
        displayValue: true,
        fontSize: 15,
        height: 48,
        width: 1.5,
        margin: 5,
      });
    } catch (error) {
      console.error("Barcode error:", error);
    }
  }, [value]);

  return (
    <svg
      ref={ref}
      role="img"
      aria-label={`AWB barcode ${value}`}
      className="mx-auto max-w-full"
    />
  );
}

function AddressBlock({ title, party }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
        {title}
      </p>
      <p className="font-bold">{party?.name || "-"}</p>
      <p className="whitespace-pre-wrap break-words">
        {party?.address || "-"}
      </p>
      <p>
        {party?.city || ""}
        {party?.state ? `, ${party.state}` : ""}
        {party?.pincode ? ` - ${party.pincode}` : ""}
      </p>
      <p className="mt-1 font-semibold">
        Mobile: {party?.mobile || "-"}
      </p>
    </div>
  );
}

function LabelPrint({ booking }) {
  const courier =
    booking.courier?.courierName ||
    booking.courier?.name ||
    "COURIER";

  return (
    <div
      id="credit-label"
      className="mx-auto w-[100mm] max-w-full border-2 border-black bg-white p-[4mm] text-black"
    >
      <div className="border-b-2 border-black pb-2 text-center">
        <h2 className="text-xl font-black uppercase">
          {courier}
        </h2>
        <p className="text-xs font-semibold">
          CREDIT SHIPMENT
        </p>
      </div>

      <div className="border-b border-black py-2">
        <Barcode value={booking.awbNumber} />
      </div>

      <div className="grid grid-cols-2 gap-2 border-b border-black py-2 text-xs">
        <div>
          <p className="font-bold">AWB NUMBER</p>
          <p className="break-all text-sm font-black">
            {booking.awbNumber}
          </p>
        </div>
        <div>
          <p className="font-bold">DESTINATION</p>
          <p className="text-sm font-black">
            {booking.destination}
          </p>
        </div>
      </div>

      <div className="border-b border-black py-2 text-xs">
        <AddressBlock
          title="Deliver To"
          party={booking.receiver}
        />
      </div>

      <div className="border-b border-black py-2 text-xs">
        <AddressBlock
          title="From"
          party={booking.sender}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 py-2 text-center text-xs">
        <div>
          <p className="font-bold">WEIGHT</p>
          <p>{booking.weightGrams} g</p>
        </div>
        <div>
          <p className="font-bold">PIECES</p>
          <p>{booking.pieces}</p>
        </div>
        <div>
          <p className="font-bold">MODE</p>
          <p>{booking.mode}</p>
        </div>
      </div>

      <div className="border-t border-black pt-2 text-center text-xs">
        <p className="font-bold">PAYMENT: CREDIT</p>
        <p>{booking.bookingNumber}</p>
      </div>
    </div>
  );
}

function ReceiptPrint({ booking }) {
  const courier =
    booking.courier?.courierName ||
    booking.courier?.name ||
    "COURIER";

  return (
    <div
      id="credit-receipt"
      className="mx-auto w-full max-w-[210mm] bg-white p-8 text-black"
    >
      <div className="flex items-start justify-between border-b-2 border-black pb-5">
        <div>
          <h1 className="text-2xl font-black uppercase">
            {courier}
          </h1>
          <p className="mt-1 text-sm">
            Credit Booking Receipt
          </p>
        </div>

        <div className="text-right text-sm">
          <p className="font-bold">
            {booking.bookingNumber}
          </p>
          <p>
            {new Date(
              booking.bookingDate
            ).toLocaleString("en-IN")}
          </p>
          <p>Status: {booking.bookingStatus}</p>
        </div>
      </div>

      <div className="my-5">
        <Barcode value={booking.awbNumber} />
      </div>

      <div className="grid grid-cols-2 gap-8 border-y py-5 text-sm">
        <AddressBlock
          title="Sender / Credit Client"
          party={booking.sender}
        />
        <AddressBlock
          title="Receiver"
          party={booking.receiver}
        />
      </div>

      <h2 className="mt-6 mb-3 text-lg font-bold">
        Shipment Details
      </h2>

      <table className="w-full border-collapse text-sm">
        <tbody>
          {[
            ["AWB Number", booking.awbNumber],
            ["Destination", booking.destination],
            ["Shipment Type", booking.shipmentType],
            ["Mode", booking.mode],
            ["Weight", `${booking.weightGrams} grams`],
            ["Pieces", booking.pieces],
            ["Contents", booking.contents || "-"],
            ["Payment Mode", "CREDIT"],
          ].map(([label, value]) => (
            <tr key={label}>
              <td className="w-1/3 border p-3 font-semibold">
                {label}
              </td>
              <td className="border p-3">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-6 mb-3 text-lg font-bold">
        Billing Details
      </h2>

      <table className="w-full border-collapse text-sm">
        <tbody>
          {[
            ["Base Rate", booking.charges?.baseRate],
            [
              "Additional Charges",
              booking.charges?.additionalAmount,
            ],
            ["Freight", booking.charges?.freight],
            [
              "Fuel Surcharge",
              booking.charges?.fuelSurcharge,
            ],
            ["GST", booking.charges?.gstAmount],
          ].map(([label, value]) => (
            <tr key={label}>
              <td className="border p-3">{label}</td>
              <td className="border p-3 text-right">
                {money(value)}
              </td>
            </tr>
          ))}

          <tr className="bg-slate-100 font-bold">
            <td className="border p-3">
              Total Credit Amount
            </td>
            <td className="border p-3 text-right">
              {money(booking.charges?.totalAmount)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="mt-8 flex justify-between border-t pt-5 text-xs">
        <p>
          This is a computer-generated booking receipt.
        </p>
        <p>Payment Terms: CREDIT</p>
      </div>
    </div>
  );
}

export default function CreditBookingPrint() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [printType, setPrintType] = useState("LABEL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadBooking() {
      try {
        setLoading(true);

        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API}/api/credit-bookings/${id}`,
          {
            signal: controller.signal,
            headers: {
              ...(token
                ? { Authorization: `Bearer ${token}` }
                : {}),
            },
          }
        );

        const result = await response.json();

        if (!response.ok || result.success === false) {
          throw new Error(
            result.message || "Unable to load booking."
          );
        }

        setBooking(result.booking);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadBooking();

    return () => controller.abort();
  }, [id]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 p-12">
        <Loader2 className="animate-spin" />
        Loading booking...
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="rounded-xl bg-red-50 p-6 text-red-700">
        {error || "Booking not found."}
      </div>
    );
  }

  return (
    <div className="credit-print-page space-y-5">
      <div className="print-controls flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
        <button
          onClick={() => navigate("/booking/credit-register")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} />
          Back to Register
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setPrintType("LABEL")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 ${
              printType === "LABEL"
                ? "bg-blue-600 text-white"
                : "border bg-white"
            }`}
          >
            <Tag size={17} />
            AWB Label
          </button>

          <button
            onClick={() => setPrintType("RECEIPT")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 ${
              printType === "RECEIPT"
                ? "bg-blue-600 text-white"
                : "border bg-white"
            }`}
          >
            <FileText size={17} />
            A4 Receipt
          </button>

          <button type="button" onClick={() => setPrintType("DECLARATION")}
            className="rounded-lg border bg-white px-4 py-2" aria-pressed={printType === "DECLARATION"}>Declaration</button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-2 text-white"
          >
            <Printer size={17} />
            Print
          </button>
        </div>
      </div>

      <div className="overflow-auto rounded-xl bg-slate-100 p-5">
        {printType === "LABEL" ? (
          <LabelPrint booking={booking} />
        ) : (
          printType === "DECLARATION" ? <div id="credit-receipt"><DeclarationCopy booking={booking} /></div> : <ReceiptPrint booking={booking} />
        )}
      </div>

      <style>{`
        @media print {
          @page {
            size: ${printType === "LABEL"
              ? "100mm 150mm"
              : "A4 portrait"};
            margin: ${printType === "LABEL"
              ? "0"
              : "10mm"};
          }

          body * {
            visibility: hidden !important;
          }

          #credit-label,
          #credit-label *,
          #credit-receipt,
          #credit-receipt * {
            visibility: visible !important;
          }

          #credit-label,
          #credit-receipt {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }

          .print-controls {
            display: none !important;
          }

          #credit-label {
            width: 100mm !important;
            max-width: 100mm !important;
          }

          #credit-receipt {
            width: 190mm !important;
            max-width: 190mm !important;
            padding: 0 !important;
          }

          table {
            page-break-inside: avoid;
          }

          svg {
            max-width: 100% !important;
          }
        }
      `}</style>
    </div>
  );
}
