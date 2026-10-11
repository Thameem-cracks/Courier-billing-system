
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  RefreshCw,
  Search,
  Printer,
  CheckCircle2,
  CreditCard,
  AlertTriangle,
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

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const statusStyle = {
  DRAFT: "bg-amber-100 text-amber-800",
  FINAL: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-800",
  COMPLETE: "bg-green-100 text-green-800",
  PROCESSING: "bg-blue-100 text-blue-800",
  NEEDS_REVIEW: "bg-red-100 text-red-800",
  UNPAID: "bg-red-100 text-red-800",
  PARTIAL: "bg-amber-100 text-amber-800",
  PAID: "bg-green-100 text-green-800",
};

function StatusBadge({ value }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
        statusStyle[value] || "bg-slate-100 text-slate-700"
      }`}
    >
      {value || "-"}
    </span>
  );
}

export default function CreditInvoiceRegister() {
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [generationFilter, setGenerationFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [finalizingId, setFinalizingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInvoices() {
      setLoading(true);
      setError("");

      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API}/api/credit-invoices`,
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
            result.message || "Unable to load invoices."
          );
        }

        setInvoices(
          Array.isArray(result.invoices) ? result.invoices : []
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadInvoices();

    return () => controller.abort();
  }, [reload]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return invoices.filter((invoice) => {
      const searchable = [
        invoice.invoiceNumber,
        invoice.clientSnapshot?.companyName,
        invoice.client?.companyName,
        invoice.client?.clientCode,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!query || searchable.includes(query)) &&
        (!status || invoice.invoiceStatus === status) &&
        (!generationFilter ||
          invoice.generationStatus === generationFilter)
      );
    });
  }, [invoices, search, status, generationFilter]);

  const totals = useMemo(() => {
    const valid = filtered.filter(
      (invoice) =>
        invoice.generationStatus === "COMPLETE" &&
        invoice.invoiceStatus !== "CANCELLED"
    );

    const finalized = valid.filter(
      (invoice) => invoice.invoiceStatus === "FINAL"
    );

    const drafts = valid.filter(
      (invoice) => invoice.invoiceStatus === "DRAFT"
    );

    const outstanding = finalized.reduce((sum, invoice) => {
      const total = Number(invoice.grandTotal || 0);
      const paid = Number(invoice.paidAmount || 0);

      return sum + Math.max(0, total - paid);
    }, 0);

    return {
      totalInvoices: valid.length,
      drafts: drafts.length,
      finalized: finalized.length,
      totalBilling: valid.reduce(
        (sum, invoice) =>
          sum + Number(invoice.grandTotal || 0),
        0
      ),
      outstanding,
    };
  }, [filtered]);

  async function handleFinalize(invoice) {
    if (
      invoice.invoiceStatus !== "DRAFT" ||
      invoice.generationStatus !== "COMPLETE"
    ) {
      setError("Only completed draft invoices can be finalized.");
      return;
    }

    const confirmed = window.confirm(
      `Finalize Invoice ${invoice.invoiceNumber}?\n\n` +
        `Client: ${
          invoice.clientSnapshot?.companyName ||
          invoice.client?.companyName ||
          "-"
        }\n` +
        `Amount: ${money(invoice.grandTotal)}\n\n` +
        "Confirm only after verifying billing and tax details. " +
        "This action makes the invoice eligible for payment collection."
    );

    if (!confirmed) return;

    setFinalizingId(invoice._id);
    setError("");
    setSuccess("");

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API}/api/credit-invoices/${invoice._id}/finalize`,
        {
          method: "POST",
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
          result.message || "Invoice finalization failed."
        );
      }

      setSuccess(
        `Invoice ${invoice.invoiceNumber} finalized successfully. ` +
          "It is now eligible for Credit Payment Collection."
      );

      setInvoices((previous) =>
        previous.map((item) =>
          item._id === invoice._id
            ? { ...item, ...result.invoice }
            : item
        )
      );

      setReload((previous) => previous + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setFinalizingId(null);
    }
  }

  const refresh = () => {
    setSuccess("");
    setReload((previous) => previous + 1);
  };

  return (
    <div className="space-y-5 pb-8">
      {/* HEADER */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Credit Invoice Register
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage draft invoices, finalize billing and collect payments
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              navigate("/billing/credit-invoice/generate")
            }
            className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
          >
            <Plus size={17} />
            Generate Invoice
          </button>

          <button
            type="button"
            onClick={() => navigate("/billing/credit-payment")}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <CreditCard size={17} />
            Payment Collection
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
          >
            <ArrowLeft size={17} />
            Dashboard
          </button>
        </div>
      </header>

      {/* MESSAGES */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertTriangle size={20} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <CheckCircle2 size={20} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Total Invoices", totals.totalInvoices, "text-slate-900"],
          ["Draft Invoices", totals.drafts, "text-amber-700"],
          ["Finalized Invoices", totals.finalized, "text-green-700"],
          ["Total Billing", money(totals.totalBilling), "text-blue-700"],
          ["Outstanding", money(totals.outstanding), "text-red-700"],
        ].map(([label, value, color]) => (
          <div
            key={label}
            className="rounded-xl border bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className={`mt-2 text-2xl font-bold ${color}`}>
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* FILTERS */}
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-4">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Invoice Number / Client"
              className="w-full rounded-lg border px-3 py-2.5 pl-10 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border px-3 py-2.5 text-sm"
          >
            <option value="">All Invoice Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="FINAL">Final</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={generationFilter}
            onChange={(e) => setGenerationFilter(e.target.value)}
            className="rounded-lg border px-3 py-2.5 text-sm"
          >
            <option value="">All Generation Statuses</option>
            <option value="COMPLETE">Complete</option>
            <option value="PROCESSING">Processing</option>
            <option value="NEEDS_REVIEW">Needs Review</option>
          </select>

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>
      </section>

      {/* INVOICE TABLE */}
      <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
          <h2 className="font-bold text-slate-800">
            Invoice Details
          </h2>

          <span className="text-sm text-slate-500">
            {filtered.length} invoice(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                {[
                  "Invoice Number",
                  "Invoice Date",
                  "Credit Client",
                  "Bookings",
                  "Subtotal",
                  "GST",
                  "Grand Total",
                  "Paid",
                  "Outstanding",
                  "Invoice Status",
                  "Generation",
                  "Payment",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-4 py-3 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y">
              {filtered.map((invoice) => {
                const grandTotal = Number(invoice.grandTotal || 0);
                const paid = Number(invoice.paidAmount || 0);
                const outstanding = Math.max(
                  0,
                  grandTotal - paid
                );

                const canFinalize =
                  invoice.invoiceStatus === "DRAFT" &&
                  invoice.generationStatus === "COMPLETE";

                const canCollect =
                  invoice.invoiceStatus === "FINAL" &&
                  invoice.generationStatus === "COMPLETE" &&
                  outstanding > 0;

                const isFinalizing = finalizingId === invoice._id;

                return (
                  <tr
                    key={invoice._id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-bold text-blue-700">
                      {invoice.invoiceNumber}
                    </td>

                    <td className="px-4 py-3">
                      {formatDate(invoice.invoiceDate)}
                    </td>

                    <td className="px-4 py-3">
                      {invoice.clientSnapshot?.companyName ||
                        invoice.client?.companyName ||
                        "-"}
                    </td>

                    <td className="px-4 py-3">
                      {invoice.bookingCount || 0}
                    </td>

                    <td className="px-4 py-3">
                      {money(invoice.subtotal)}
                    </td>

                    <td className="px-4 py-3">
                      {money(invoice.gstAmount)}
                    </td>

                    <td className="px-4 py-3 font-semibold">
                      {money(grandTotal)}
                    </td>

                    <td className="px-4 py-3">
                      {money(paid)}
                    </td>

                    <td className="px-4 py-3 font-bold text-red-700">
                      {money(outstanding)}
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge value={invoice.invoiceStatus} />
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge value={invoice.generationStatus} />
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge value={invoice.paymentStatus} />
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            invoice.generationStatus !== "COMPLETE"
                          }
                          onClick={() =>
                            navigate(
                              `/billing/credit-invoice/print/${invoice._id}`
                            )
                          }
                          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
                        >
                          <Printer size={15} />
                          Print
                        </button>

                        {canFinalize && (
                          <button
                            type="button"
                            disabled={isFinalizing}
                            onClick={() => handleFinalize(invoice)}
                            className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                          >
                            {isFinalizing ? (
                              <Loader2
                                size={15}
                                className="animate-spin"
                              />
                            ) : (
                              <CheckCircle2 size={15} />
                            )}
                            Finalize
                          </button>
                        )}

                        {canCollect && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate("/billing/credit-payment")
                            }
                            className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white"
                          >
                            <CreditCard size={15} />
                            Collect
                          </button>
                        )}

                        {invoice.generationStatus ===
                          "NEEDS_REVIEW" && (
                          <span className="text-xs font-semibold text-red-600">
                            Reconciliation Required
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {loading && (
            <div className="flex items-center justify-center gap-2 p-8 text-slate-500">
              <Loader2 size={20} className="animate-spin" />
              Loading invoices...
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-slate-500">
              No invoices found.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
