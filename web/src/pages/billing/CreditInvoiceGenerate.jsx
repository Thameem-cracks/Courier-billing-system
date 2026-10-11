
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calculator,
  FilePlus2,
  Loader2,
  Printer,
} from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

const fieldClass =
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
    const error = new Error(result.message || "Request failed.");
    error.details = result;
    throw error;
  }

  return result;
}

export default function CreditInvoiceGenerate() {
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [client, setClient] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [remarks, setRemarks] = useState("");

  const [preview, setPreview] = useState(null);
  const [generated, setGenerated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    api("/api/credit-clients")
      .then((result) => {
        if (active) {
          setClients(result.clients || []);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function clearPreview() {
    setPreview(null);
    setGenerated(null);
    setError("");
  }

  async function handlePreview() {
    setError("");
    setPreview(null);
    setGenerated(null);

    if (!client || !fromDate || !toDate || fromDate > toDate) {
      setError("Select a client and a valid billing period.");
      return;
    }

    setPreviewing(true);

    try {
      const result = await api("/api/credit-invoices/preview", {
        method: "POST",
        body: JSON.stringify({ client, fromDate, toDate }),
      });

      setPreview(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewing(false);
    }
  }

  async function handleGenerate() {
    if (!preview?.bookingCount || generating) return;

    const confirmed = window.confirm(
      `Generate a draft invoice for ${preview.bookingCount} bookings?`
    );

    if (!confirmed) return;

    setGenerating(true);
    setError("");

    try {
      const result = await api("/api/credit-invoices/generate", {
        method: "POST",
        body: JSON.stringify({
          client,
          fromDate,
          toDate,
          remarks,
        }),
      });

      setGenerated(result.invoice);
      setPreview(null);
    } catch (err) {
      setError(
        err.details?.invoiceId
          ? `${err.message} Invoice ID: ${err.details.invoiceId}`
          : err.message
      );
      setPreview(null);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">
            Generate Credit Invoice
          </h1>
          <p className="text-sm text-slate-500">
            Consolidate uninvoiced credit bookings
          </p>
        </div>

        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} />
          Dashboard
        </button>
      </header>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {generated && (
        <section className="rounded-xl border bg-white p-6">
          <h2 className="text-xl font-bold text-green-700">
            Draft Invoice Generated
          </h2>
          <p className="mt-2">
            Invoice Number: <strong>{generated.invoiceNumber}</strong>
          </p>
          <p>
            Total: <strong>{money(generated.grandTotal)}</strong>
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={() =>
                navigate(`/billing/credit-invoice/print/${generated._id}`)
              }
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white"
            >
              <Printer size={17} />
              View / Print
            </button>

            <button
              onClick={() => navigate("/billing/credit-invoices")}
              className="rounded-lg bg-slate-800 px-4 py-2 text-white"
            >
              Invoice Register
            </button>
          </div>
        </section>
      )}

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-4 text-lg font-bold">
          Invoice Selection
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          <label>
            <span className="mb-1 block text-sm font-medium">
              Credit Client
            </span>
            <select
              className={fieldClass}
              value={client}
              disabled={loading || generating}
              onChange={(e) => {
                setClient(e.target.value);
                clearPreview();
              }}
            >
              <option value="">Select Client</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.clientCode} - {c.companyName}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1 block text-sm font-medium">
              From Date
            </span>
            <input
              type="date"
              className={fieldClass}
              value={fromDate}
              disabled={generating}
              onChange={(e) => {
                setFromDate(e.target.value);
                clearPreview();
              }}
            />
          </label>

          <label>
            <span className="mb-1 block text-sm font-medium">
              To Date
            </span>
            <input
              type="date"
              className={fieldClass}
              value={toDate}
              disabled={generating}
              onChange={(e) => {
                setToDate(e.target.value);
                clearPreview();
              }}
            />
          </label>
        </div>

        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium">
            Remarks
          </span>
          <textarea
            rows={2}
            className={fieldClass}
            value={remarks}
            disabled={generating}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Monthly credit billing"
          />
        </label>

        <button
          onClick={handlePreview}
          disabled={previewing || generating}
          className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-white disabled:opacity-50"
        >
          {previewing ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Calculator size={17} />
          )}
          Preview Invoice
        </button>
      </section>

      {preview && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Eligible Bookings", preview.bookingCount],
              ["Taxable Amount", money(preview.totals?.taxableAmount)],
              ["GST", money(preview.totals?.gstAmount)],
              ["Grand Total", money(preview.totals?.grandTotal)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border bg-white p-5">
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-bold">{value}</p>
              </div>
            ))}
          </section>

          <section className="overflow-hidden rounded-xl border bg-white">
            <div className="border-b p-4 font-bold">
              Eligible AWB Details
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    {[
                      "AWB", "Date", "Courier", "Receiver",
                      "Destination", "Weight", "Taxable",
                      "GST", "Total",
                    ].map((heading) => (
                      <th key={heading} className="px-4 py-3">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(preview.bookings || []).map((b) => (
                    <tr key={b._id}>
                      <td className="px-4 py-3 font-semibold">
                        {b.awbNumber}
                      </td>
                      <td className="px-4 py-3">
                        {new Date(b.bookingDate).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-4 py-3">
                        {b.courier?.courierName ||
                          b.courier?.name || "-"}
                      </td>
                      <td className="px-4 py-3">
                        {b.receiver?.name || "-"}
                      </td>
                      <td className="px-4 py-3">{b.destination}</td>
                      <td className="px-4 py-3">{b.weightGrams} g</td>
                      <td className="px-4 py-3">
                        {money(b.charges?.taxableAmount)}
                      </td>
                      <td className="px-4 py-3">
                        {money(b.charges?.gstAmount)}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {money(b.charges?.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="flex justify-end rounded-xl border bg-white p-5">
            <button
              onClick={handleGenerate}
              disabled={!preview.bookingCount || generating}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
            >
              {generating ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <FilePlus2 size={17} />
              )}
              Generate Draft Invoice
            </button>
          </div>
        </>
      )}
    </div>
  );
}
