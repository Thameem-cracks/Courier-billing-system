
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

export default function CreditPaymentReceipt() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API}/api/credit-payments/${id}`,
          {
            signal: controller.signal,
            headers: {
              ...(token
                ? { Authorization: `Bearer ${token}` }
                : {}),
            },
          }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok || result.success === false) {
          throw new Error(
            result.message || "Unable to load receipt."
          );
        }

        setPayment(result.payment);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [id]);

  if (loading) return <p className="p-8">Loading receipt...</p>;

  if (error || !payment) {
    return (
      <div className="rounded-lg bg-red-50 p-6 text-red-700">
        {error || "Receipt not found."}
      </div>
    );
  }

  const client = payment.client || {};
  const invoice = payment.invoice || {};

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="no-print flex flex-wrap justify-between gap-3 rounded-xl border bg-white p-4">
        <button
          onClick={() => navigate("/billing/credit-payments")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} />
          Payment Register
        </button>

        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-white"
        >
          <Printer size={17} />
          Print A4 Receipt
        </button>
      </div>

      <article
        id="payment-receipt"
        className="mx-auto w-full max-w-[210mm] bg-white p-8 text-black"
      >
        <header className="border-b-2 border-black pb-5 text-center">
          <h1 className="text-2xl font-black">
            PAYMENT RECEIPT
          </h1>
          <p className="mt-2 text-sm">
            Credit Invoice Payment Acknowledgement
          </p>
        </header>

        <div className="mt-6 grid grid-cols-2 gap-6 text-sm">
          <div>
            <h2 className="mb-2 font-bold">RECEIVED FROM</h2>
            <p className="font-bold">{client.companyName || "-"}</p>
            <p>{client.billingAddress || ""}</p>
            <p>
              {[client.city, client.state, client.pincode]
                .filter(Boolean)
                .join(", ")}
            </p>
            {client.gstin && <p>GSTIN: {client.gstin}</p>}
          </div>

          <div className="text-right">
            <p>
              <strong>Receipt No:</strong> {payment.receiptNumber}
            </p>
            <p>
              <strong>Receipt Date:</strong> {date(payment.paymentDate)}
            </p>
            <p>
              <strong>Invoice No:</strong>{" "}
              {invoice.invoiceNumber || "-"}
            </p>
            <p>
              <strong>Status:</strong> {payment.status}
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-lg border-2 border-black p-6 text-center">
          <p className="text-sm">PAYMENT AMOUNT</p>
          <p className="mt-2 text-3xl font-black">
            {money(payment.amount)}
          </p>
        </div>

        <h2 className="mb-3 mt-8 font-bold">Payment Details</h2>

        <table className="w-full border-collapse text-sm">
          <tbody>
            {[
              ["Payment Mode", payment.paymentMode],
              ["Reference Number", payment.referenceNumber || "-"],
              ["Bank Name", payment.bankName || "-"],
              ["Invoice Amount", money(invoice.grandTotal)],
              ["Current Invoice Paid", money(invoice.paidAmount)],
              [
                "Current Outstanding",
                money(
                  Math.max(
                    0,
                    Number(invoice.grandTotal || 0) -
                      Number(invoice.paidAmount || 0)
                  )
                ),
              ],
            ].map(([label, value]) => (
              <tr key={label}>
                <th className="w-1/2 border p-3 text-left">
                  {label}
                </th>
                <td className="border p-3">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {payment.remarks && (
          <p className="mt-6 text-sm">
            <strong>Remarks:</strong> {payment.remarks}
          </p>
        )}

        <div className="mt-14 border-t pt-4 text-center text-xs">
          Computer-generated payment acknowledgement.
          Invoice balances shown are current and may include
          payments made after this receipt.
        </div>
      </article>

      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }

          body * {
            visibility: hidden !important;
          }

          #payment-receipt,
          #payment-receipt * {
            visibility: visible !important;
          }

          #payment-receipt {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 186mm !important;
            max-width: 186mm !important;
            padding: 0 !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
