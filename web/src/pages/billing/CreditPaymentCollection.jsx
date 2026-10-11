
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, CreditCard, Loader2,
  Receipt, RefreshCw,
} from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

const field =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 " +
  "text-sm outline-none focus:border-blue-500";

async function api(path, options = {}) {
  const token = localStorage.getItem("token");

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Request failed.");
  }

  return result;
}

const newPaymentKey = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  throw new Error("Secure request ID generation is unavailable.");
};

export default function CreditPaymentCollection() {
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("NEFT");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [remarks, setRemarks] = useState("");

  const [requestKey, setRequestKey] = useState(newPaymentKey);
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const invoice = useMemo(
    () => invoices.find((item) => item._id === invoiceId),
    [invoices, invoiceId]
  );

  const outstanding = invoice
    ? Math.max(
        0,
        Math.round(
          (Number(invoice.grandTotal || 0) -
            Number(invoice.paidAmount || 0)) * 100
        ) / 100
      )
    : 0;


async function loadInvoices() {
  setLoading(true);
  setError("");

  try {
    const result = await api("/api/credit-invoices");

    const allInvoices = result.invoices || [];

    console.log("Credit Invoices:", allInvoices);

    const availableInvoices = allInvoices.filter((item) => {
      const total = Number(item.grandTotal || 0);
      const paid = Number(item.paidAmount || 0);

      return (
        item.invoiceStatus === "FINAL" &&
        item.generationStatus === "COMPLETE" &&
        total > paid
      );
    });

    setInvoices(availableInvoices);

    if (availableInvoices.length === 0) {
      setError(
        allInvoices.length === 0
          ? "No credit invoices found. Generate an invoice first."
          : "No finalized invoices with outstanding balances found. " +
            "Check the Credit Invoice Register and finalize the invoice."
      );
    }
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
}

  useEffect(() => {
    loadInvoices();
  }, []);

  function resetPayment() {
    setInvoiceId("");
    setAmount("");
    setPaymentMode("NEFT");
    setReferenceNumber("");
    setBankName("");
    setRemarks("");
    setReceipt(null);
    setError("");
    setNotice("");
    setRequestKey(newPaymentKey());
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!invoice) {
      setError("Select an invoice.");
      return;
    }

    const value = Number(amount);

    if (
      !Number.isFinite(value) ||
      value <= 0 ||
      Math.round(value * 100) !== value * 100 ||
      value > outstanding
    ) {
      setError("Enter a valid amount within the outstanding balance.");
      return;
    }

    if (paymentMode !== "CASH" && !referenceNumber.trim()) {
      setError("Enter the payment reference number.");
      return;
    }

    const confirmed = window.confirm(
      `Record payment of ${money(value)} against ${invoice.invoiceNumber}?`
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      const result = await api("/api/credit-payments", {
        method: "POST",
        body: JSON.stringify({
          invoice: invoiceId,
          amount: value,
          paymentMode,
          referenceNumber: referenceNumber.trim(),
          bankName: bankName.trim(),
          remarks: remarks.trim(),
          idempotencyKey: requestKey,
        }),
      });

      setReceipt(result.payment);
      setNotice(result.duplicate
        ? "Existing payment request found."
        : "Payment recorded successfully.");

      await loadInvoices();
    } catch (err) {
      setError(
        `${err.message} Do not submit a new payment request ` +
        "until this payment is verified in the register."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">Credit Payment Collection</h1>
          <p className="text-sm text-slate-500">
            Record invoice payments and monitor balances
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} /> Dashboard
        </button>
      </header>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
          {notice}
        </div>
      )}

      {receipt ? (
        <section className="rounded-xl border bg-white p-6">
          <h2 className="text-xl font-bold text-green-700">
            Payment Recorded
          </h2>
          <p className="mt-3">
            Receipt Number: <strong>{receipt.receiptNumber}</strong>
          </p>
          <p>
            Amount: <strong>{money(receipt.amount)}</strong>
          </p>
          <p>
            Mode: <strong>{receipt.paymentMode}</strong>
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(`/billing/credit-payment/receipt/${receipt._id}`)
              }
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white"
            >
              <Receipt size={17} /> Print Receipt
            </button>

            <button
              type="button"
              onClick={resetPayment}
              className="rounded-lg bg-green-600 px-4 py-2 text-white"
            >
              New Payment
            </button>
          </div>
        </section>
      ) : (
        <form
          onSubmit={submit}
          className="space-y-5 rounded-xl border bg-white p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Payment Entry</h2>

            <button
              type="button"
              onClick={loadInvoices}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
            >
              <RefreshCw size={16} /> Refresh
            </button>
          </div>


<label className="block">
  <span className="mb-1 block text-sm font-medium">
    Select Outstanding Invoice *
  </span>

  <select
    className={field}
    value={invoiceId}
    disabled={loading || saving}
    required
    onChange={(e) => {
      setInvoiceId(e.target.value);
      setAmount("");
      setRequestKey(newPaymentKey());
    }}
  >
    <option value="">
      {loading
        ? "Loading Invoices..."
        : invoices.length === 0
          ? "No Outstanding Invoices Available"
          : "Select Invoice Number"}
    </option>

    {invoices.map((item) => {
      const outstanding =
        Number(item.grandTotal || 0) -
        Number(item.paidAmount || 0);

      return (
        <option key={item._id} value={item._id}>
          {item.invoiceNumber} |{" "}
          {item.clientSnapshot?.companyName ||
            item.client?.companyName ||
            "Unknown Client"}{" "}
          | Outstanding: {money(outstanding)}
        </option>
      );
    })}
  </select>
</label>

          {invoice && (
            <div className="grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <p className="text-sm text-slate-500">Invoice Amount</p>
                <p className="text-xl font-bold">
                  {money(invoice.grandTotal)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Paid Amount</p>
                <p className="text-xl font-bold">
                  {money(invoice.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Outstanding</p>
                <p className="text-xl font-bold text-red-700">
                  {money(outstanding)}
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="mb-1 block text-sm font-medium">
                Payment Amount *
              </span>
              <input
                type="number"
                min="0.01"
                max={outstanding || undefined}
                step="0.01"
                className={field}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>

            <label>
              <span className="mb-1 block text-sm font-medium">
                Payment Mode *
              </span>
              <select
                className={field}
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
              >
                {[
                  "CASH", "UPI", "NEFT", "RTGS",
                  "IMPS", "CHEQUE", "OTHER",
                ].map((mode) => (
                  <option key={mode} value={mode}>{mode}</option>
                ))}
              </select>
            </label>

            <label>
              <span className="mb-1 block text-sm font-medium">
                Reference Number
              </span>
              <input
                className={field}
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="UTR / UPI / Cheque Number"
              />
            </label>

            <label>
              <span className="mb-1 block text-sm font-medium">
                Bank Name
              </span>
              <input
                className={field}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-medium">
              Remarks
            </span>
            <textarea
              rows={2}
              className={field}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </label>

          <button
            type="submit"
            disabled={!invoice || saving}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {saving
              ? <Loader2 size={17} className="animate-spin" />
              : <CreditCard size={17} />}
            Record Payment
          </button>
        </form>
      )}
    </div>
  );
}
