
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Search,
  RefreshCw,
  Printer,
  Download,
} from "lucide-react";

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

export default function CreditPaymentRegister() {
  const navigate = useNavigate();

  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");

      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API}/api/credit-payments`,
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
            result.message || "Unable to load payments."
          );
        }

        setPayments(result.payments || []);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return payments.filter((payment) => {
      const searchable = [
        payment.receiptNumber,
        payment.invoice?.invoiceNumber,
        payment.client?.companyName,
        payment.client?.clientCode,
        payment.referenceNumber,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!q || searchable.includes(q)) &&
        (!mode || payment.paymentMode === mode) &&
        (!status || payment.status === status)
      );
    });
  }, [payments, search, mode, status]);

  const totalReceived = filtered
    .filter((payment) => payment.status === "RECEIVED")
    .reduce(
      (sum, payment) => sum + Number(payment.amount || 0),
      0
    );

  function exportCSV() {
    const headers = [
      "Receipt Number",
      "Payment Date",
      "Invoice Number",
      "Client",
      "Payment Mode",
      "Reference Number",
      "Bank",
      "Amount",
      "Status",
      "Remarks",
    ];

    const safe = (value) => {
      let text = String(value ?? "");

      if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const rows = filtered.map((p) => [
      p.receiptNumber,
      date(p.paymentDate),
      p.invoice?.invoiceNumber,
      p.client?.companyName,
      p.paymentMode,
      p.referenceNumber,
      p.bankName,
      p.amount,
      p.status,
      p.remarks,
    ]);

    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map(safe).join(","))
        .join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "credit-payment-register.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">
            Credit Payment Register
          </h1>
          <p className="text-sm text-slate-500">
            Client payment history and receipts
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate("/billing/credit-payment")}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-white"
          >
            <Plus size={17} />
            New Payment
          </button>

          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
          >
            <ArrowLeft size={17} />
            Dashboard
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-slate-500">
            Received Payments
          </p>
          <p className="mt-2 text-2xl font-bold">
            {filtered.filter((p) => p.status === "RECEIVED").length}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-slate-500">
            Total Amount Received
          </p>
          <p className="mt-2 text-2xl font-bold text-green-700">
            {money(totalReceived)}
          </p>
        </div>
      </div>

      <section className="rounded-xl border bg-white p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-3 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Receipt / Invoice / Client"
              className="w-full rounded-lg border px-3 py-2.5 pl-10"
            />
          </div>

          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-lg border px-3 py-2.5"
          >
            <option value="">All Payment Modes</option>
            {[
              "CASH",
              "UPI",
              "NEFT",
              "RTGS",
              "IMPS",
              "CHEQUE",
              "OTHER",
            ].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border px-3 py-2.5"
          >
            <option value="">All Statuses</option>
            <option value="RECEIVED">Received</option>
            <option value="REVERSED">Reversed</option>
          </select>

          <div className="flex gap-2">
            <button
              onClick={() => setReload((n) => n + 1)}
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-white"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              onClick={exportCSV}
              disabled={!filtered.length}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-white disabled:opacity-50"
            >
              <Download size={16} />
              CSV
            </button>
          </div>
        </div>
      </section>

      <section className="overflow-x-auto rounded-xl border bg-white">
        <table className="min-w-full whitespace-nowrap text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              {[
                "Receipt Number",
                "Date",
                "Invoice Number",
                "Client",
                "Mode",
                "Reference",
                "Bank",
                "Amount",
                "Status",
                "Print",
              ].map((heading) => (
                <th key={heading} className="px-4 py-3">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y">
            {filtered.map((payment) => (
              <tr key={payment._id}>
                <td className="px-4 py-3 font-semibold">
                  {payment.receiptNumber}
                </td>
                <td className="px-4 py-3">
                  {date(payment.paymentDate)}
                </td>
                <td className="px-4 py-3">
                  {payment.invoice?.invoiceNumber || "-"}
                </td>
                <td className="px-4 py-3">
                  {payment.client?.companyName || "-"}
                </td>
                <td className="px-4 py-3">
                  {payment.paymentMode}
                </td>
                <td className="px-4 py-3">
                  {payment.referenceNumber || "-"}
                </td>
                <td className="px-4 py-3">
                  {payment.bankName || "-"}
                </td>
                <td className="px-4 py-3 font-semibold">
                  {money(payment.amount)}
                </td>
                <td className="px-4 py-3">
                  {payment.status}
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() =>
                      navigate(
                        `/billing/credit-payment/receipt/${payment._id}`
                      )
                    }
                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-white"
                  >
                    <Printer size={15} />
                    Receipt
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!loading && filtered.length === 0 && (
          <p className="p-8 text-center text-slate-500">
            No payments found.
          </p>
        )}
      </section>
    </div>
  );
}
