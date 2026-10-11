
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  RefreshCw,
  Download,
  Search,
  Printer,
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

const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

const bucketNames = {
  current: "Not Yet Due",
  days0to30: "0–30 Days",
  days31to60: "31–60 Days",
  days61to90: "61–90 Days",
  days90plus: "90+ Days",
  noDueDate: "No Due Date",
};

export default function CreditAgeingReport() {
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [asOfDate, setAsOfDate] = useState(null);
  const [search, setSearch] = useState("");
  const [bucket, setBucket] = useState("");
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
          `${API}/api/credit-ageing`,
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
            result.message || "Unable to load ageing report."
          );
        }

        setRecords(result.records || []);
        setAsOfDate(result.asOfDate);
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

    load();

    return () => controller.abort();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return records.filter((record) => {
      const text = [
        record.invoiceNumber,
        record.clientName,
        record.clientCode,
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!q || text.includes(q)) &&
        (!bucket || record.bucket === bucket)
      );
    });
  }, [records, search, bucket]);

  const summary = useMemo(() => {
    const values = {
      current: 0,
      days0to30: 0,
      days31to60: 0,
      days61to90: 0,
      days90plus: 0,
      noDueDate: 0,
      totalOutstanding: 0,
    };

    for (const record of filtered) {
      const amount = Number(record.outstandingAmount || 0);

      values[record.bucket] += amount;
      values.totalOutstanding += amount;
    }

    return values;
  }, [filtered]);

  const clientSummary = useMemo(() => {
    const grouped = new Map();

    for (const record of filtered) {
      const key = String(
        record.clientId || record.clientCode || record.clientName
      );

      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          clientName: record.clientName,
          clientCode: record.clientCode,
          invoiceCount: 0,
          outstanding: 0,
        });
      }

      const item = grouped.get(key);

      item.invoiceCount += 1;
      item.outstanding += Number(record.outstandingAmount || 0);
    }

    return [...grouped.values()].sort(
      (a, b) => b.outstanding - a.outstanding
    );
  }, [filtered]);

  function exportCSV() {
    const headings = [
      "Client Code",
      "Client Name",
      "Invoice Number",
      "Invoice Date",
      "Due Date",
      "Invoice Amount",
      "Paid Amount",
      "Outstanding Amount",
      "Overdue Days",
      "Ageing Bucket",
    ];

    const rows = filtered.map((r) => [
      r.clientCode,
      r.clientName,
      r.invoiceNumber,
      date(r.invoiceDate),
      date(r.dueDate),
      r.grandTotal,
      r.paidAmount,
      r.outstandingAmount,
      r.overdueDays ?? "",
      bucketNames[r.bucket] || r.bucket,
    ]);

    const csvCell = (value) => {
      let text = String(value ?? "");

      if (/^\s*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv =
      "\uFEFF" +
      [headings, ...rows]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "credit-outstanding-ageing.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  const cards = [
    ["Not Yet Due", summary.current],
    ["0–30 Days", summary.days0to30],
    ["31–60 Days", summary.days31to60],
    ["61–90 Days", summary.days61to90],
    ["90+ Days", summary.days90plus],
    ["No Due Date", summary.noDueDate],
  ];

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">
            Credit Outstanding Ageing Report
          </h1>
          <p className="text-sm text-slate-500">
            Client-wise overdue analysis
            {asOfDate && ` — As of ${date(asOfDate)}`}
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
        <div className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border bg-white p-5"
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold">
              {money(value)}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white p-5">
        <p className="text-sm text-slate-500">
          Total Outstanding — Filtered Records
        </p>
        <p className="mt-2 text-3xl font-bold text-red-700">
          {money(summary.totalOutstanding)}
        </p>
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
              placeholder="Client / Invoice Number"
              className="w-full rounded-lg border px-3 py-2.5 pl-10"
            />
          </div>

          <select
            value={bucket}
            onChange={(e) => setBucket(e.target.value)}
            className="rounded-lg border px-3 py-2.5"
          >
            <option value="">All Ageing Buckets</option>
            {Object.entries(bucketNames).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <button
            onClick={() => setReload((n) => n + 1)}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white"
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            onClick={exportCSV}
            disabled={!filtered.length}
            className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-white disabled:opacity-50"
          >
            <Download size={17} />
            Export Excel CSV
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-4 font-bold">
          Client-wise Outstanding Summary
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-100">
              <tr>
                {[
                  "Client Code",
                  "Client Name",
                  "Invoices",
                  "Outstanding",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y">
              {clientSummary.map((client) => (
                <tr key={client.key}>
                  <td className="px-4 py-3">
                    {client.clientCode}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {client.clientName}
                  </td>
                  <td className="px-4 py-3">
                    {client.invoiceCount}
                  </td>
                  <td className="px-4 py-3 font-bold text-red-700">
                    {money(client.outstanding)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && clientSummary.length === 0 && (
            <p className="p-6 text-center text-slate-500">
              No outstanding clients found.
            </p>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-4 font-bold">
          Invoice-wise Ageing Details
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-slate-100">
              <tr>
                {[
                  "Invoice",
                  "Client",
                  "Invoice Date",
                  "Due Date",
                  "Invoice Amount",
                  "Paid",
                  "Outstanding",
                  "Overdue Days",
                  "Ageing",
                  "Print",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y">
              {filtered.map((record) => (
                <tr key={record.invoiceId}>
                  <td className="px-4 py-3 font-semibold">
                    {record.invoiceNumber}
                  </td>
                  <td className="px-4 py-3">
                    {record.clientName}
                  </td>
                  <td className="px-4 py-3">
                    {date(record.invoiceDate)}
                  </td>
                  <td className="px-4 py-3">
                    {date(record.dueDate)}
                  </td>
                  <td className="px-4 py-3">
                    {money(record.grandTotal)}
                  </td>
                  <td className="px-4 py-3">
                    {money(record.paidAmount)}
                  </td>
                  <td className="px-4 py-3 font-bold text-red-700">
                    {money(record.outstandingAmount)}
                  </td>
                  <td className="px-4 py-3">
                    {record.overdueDays ?? "-"}
                  </td>
                  <td className="px-4 py-3">
                    {bucketNames[record.bucket]}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() =>
                        navigate(
                          `/billing/credit-invoice/print/${record.invoiceId}`
                        )
                      }
                      className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-white"
                    >
                      <Printer size={15} />
                      Invoice
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
