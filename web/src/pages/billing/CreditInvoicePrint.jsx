
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

export default function CreditInvoicePrint() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API}/api/credit-invoices/${id}`,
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
            result.message || "Unable to load invoice."
          );
        }

        setInvoice(result.invoice);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [id]);

  if (loading) return <p className="p-8">Loading invoice...</p>;

  if (error || !invoice) {
    return (
      <p className="rounded-lg bg-red-50 p-6 text-red-700">
        {error || "Invoice not found."}
      </p>
    );
  }

  if (invoice.generationStatus !== "COMPLETE") {
    return (
      <div className="rounded-lg bg-amber-50 p-6">
        This invoice is not ready for printing.
        Generation status: {invoice.generationStatus}.
        Administrator reconciliation may be required.
      </div>
    );
  }

  const client = invoice.clientSnapshot || {};
  const lines = invoice.lines || [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="no-print flex flex-wrap justify-between gap-3 rounded-lg border bg-white p-4">
        <button
          onClick={() => navigate("/billing/credit-invoices")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} />
          Back to Register
        </button>

        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-2 text-white"
        >
          <Printer size={17} />
          Print A4
        </button>
      </div>

      <article
        id="invoice-print"
        className="mx-auto w-full max-w-[210mm] bg-white p-8 text-black"
      >
        <div className="border-b-2 border-black pb-5 text-center">
          <h1 className="text-2xl font-black">
            CREDIT BILLING STATEMENT
          </h1>
          <p className="mt-1 text-sm">
            {invoice.invoiceStatus} — Not a finalized GST tax invoice
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-6 text-sm">
          <div>
            <h2 className="mb-2 font-bold">BILL TO</h2>
            <p className="font-bold">{client.companyName}</p>
            <p>{client.billingAddress}</p>
            <p>
              {client.city}, {client.state} - {client.pincode}
            </p>
            <p>GSTIN: {client.gstin || "Not provided"}</p>
          </div>

          <div className="text-right">
            <p>
              <strong>Invoice No:</strong> {invoice.invoiceNumber}
            </p>
            <p>
              <strong>Date:</strong> {date(invoice.invoiceDate)}
            </p>
            <p>
              <strong>Period:</strong> {date(invoice.periodFrom)}
              {" to "}
              {date(invoice.periodTo)}
            </p>
            <p>
              <strong>Bookings:</strong> {invoice.bookingCount}
            </p>
            <p>
              <strong>Payment:</strong> {invoice.paymentStatus}
            </p>
          </div>
        </div>

        <h2 className="mb-3 mt-7 font-bold">
          AWB-wise Billing Details
        </h2>

        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              {[
                "S.No",
                "Date",
                "AWB",
                "Courier",
                "Destination",
                "Weight",
                "Taxable",
                "GST",
                "Total",
              ].map((heading) => (
                <th key={heading} className="border p-2 text-left">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {lines.map((line, index) => (
              <tr key={`${line.booking}-${index}`}>
                <td className="border p-2">{index + 1}</td>
                <td className="border p-2">
                  {date(line.bookingDate)}
                </td>
                <td className="border p-2 font-semibold">
                  {line.awbNumber}
                </td>
                <td className="border p-2">
                  {line.courierName}
                </td>
                <td className="border p-2">
                  {line.destination}
                </td>
                <td className="border p-2">
                  {line.weightGrams} g
                </td>
                <td className="border p-2 text-right">
                  {money(line.taxableAmount)}
                </td>
                <td className="border p-2 text-right">
                  {money(line.gstAmount)}
                </td>
                <td className="border p-2 text-right">
                  {money(line.totalAmount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 ml-auto w-full max-w-xs text-sm">
          <div className="flex justify-between border-b py-2">
            <span>Taxable Subtotal</span>
            <strong>{money(invoice.subtotal)}</strong>
          </div>

          <div className="flex justify-between border-b py-2">
            <span>GST</span>
            <strong>{money(invoice.gstAmount)}</strong>
          </div>

          <div className="flex justify-between border-b-2 border-black py-3 text-lg font-bold">
            <span>Grand Total</span>
            <span>{money(invoice.grandTotal)}</span>
          </div>
        </div>

        {invoice.remarks && (
          <p className="mt-6 text-sm">
            <strong>Remarks:</strong> {invoice.remarks}
          </p>
        )}

        <div className="mt-10 border-t pt-4 text-center text-xs">
          Computer-generated draft billing statement.
          Subject to verification and finalization.
        </div>
      </article>

      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }

          body * {
            visibility: hidden !important;
          }

          #invoice-print,
          #invoice-print * {
            visibility: visible !important;
          }

          #invoice-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 190mm !important;
            max-width: 190mm !important;
            padding: 0 !important;
          }

          #invoice-print table {
            width: 100% !important;
          }

          #invoice-print th,
          #invoice-print td {
            overflow-wrap: anywhere;
          }

          #invoice-print thead {
            display: table-header-group;
          }

          #invoice-print tr {
            break-inside: avoid;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
