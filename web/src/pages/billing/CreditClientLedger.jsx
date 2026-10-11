
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  Printer,
  Download,
  RefreshCw,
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

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

const localDate = (date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const map = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

  return `${map.year}-${map.month}-${map.day}`;
};

function csvCell(value) {
  let text = String(value ?? "");

  if (/^\s*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export default function CreditClientLedger() {
  const navigate = useNavigate();

  const today = localDate(new Date());
  const firstDay = `${today.slice(0, 7)}-01`;

  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState("");
  const [fromDate, setFromDate] = useState(firstDay);
  const [toDate, setToDate] = useState(today);
  const [ledger, setLedger] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadClients() {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API}/api/credit-clients`,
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
            result.message || "Unable to load clients."
          );
        }

        setClients(
          Array.isArray(result.clients) ? result.clients : []
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      }
    }

    loadClients();

    return () => controller.abort();
  }, []);

  async function loadLedger() {
    if (!clientId) {
      setError("Select a Credit Client.");
      return;
    }

    if (!fromDate || !toDate || fromDate > toDate) {
      setError("Enter a valid date range.");
      return;
    }

    setLoading(true);
    setError("");
    setLedger(null);

    try {
      const token = localStorage.getItem("token");

      const query = new URLSearchParams({
        clientId,
        fromDate,
        toDate,
      });

      const response = await fetch(
        `${API}/api/credit-ledger?${query}`,
        {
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
          result.message || "Unable to load ledger."
        );
      }

      setLedger(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function exportCSV() {
    if (!ledger) return;

    const rows = [
      ["Client", ledger.client.companyName],
      ["Client Code", ledger.client.clientCode],
      ["From Date", ledger.period.fromDate],
      ["To Date", ledger.period.toDate],
      [],
      [
        "Date",
        "Particulars",
        "Reference",
        "Debit",
        "Credit",
        "Balance",
      ],
      [
        "",
        "Opening Balance",
        "",
        "",
        "",
        ledger.summary.openingBalance,
      ],
      ...ledger.entries.map((entry) => [
        formatDate(entry.date),
        entry.particulars,
        entry.reference,
        entry.debit,
        entry.credit,
        entry.balance,
      ]),
      [
        "",
        "Closing Balance",
        "",
        ledger.summary.totalDebit,
        ledger.summary.totalCredit,
        ledger.summary.closingBalance,
      ],
    ];

    const csv =
      "\uFEFF" +
      rows.map((row) => row.map(csvCell).join(",")).join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `credit-client-ledger-${fromDate}-${toDate}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">
            Credit Client Ledger
          </h1>
          <p className="text-sm text-slate-500">
            Client-wise Statement of Account
          </p>
        </div>

        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} />
          Dashboard
        </button>
      </div>

      {error && (
        <div className="no-print rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      <section className="no-print rounded-xl border bg-white p-5">
        <div className="grid gap-4 md:grid-cols-4">
          <label>
            <span className="mb-1 block text-sm font-medium">
              Credit Client *
            </span>

            <select
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setLedger(null);
              }}
              className="w-full rounded-lg border px-3 py-2.5"
            >
              <option value="">Select Client</option>

              {clients.map((client) => (
                <option key={client._id} value={client._id}>
                  {client.clientCode
                    ? `${client.clientCode} - `
                    : ""}
                  {client.companyName}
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
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setLedger(null);
              }}
              className="w-full rounded-lg border px-3 py-2.5"
            />
          </label>

          <label>
            <span className="mb-1 block text-sm font-medium">
              To Date
            </span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setLedger(null);
              }}
              className="w-full rounded-lg border px-3 py-2.5"
            />
          </label>

          <button
            onClick={loadLedger}
            disabled={loading}
            className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-white disabled:opacity-50"
          >
            <Search size={17} />
            {loading ? "Loading..." : "View Ledger"}
          </button>
        </div>
      </section>

      {ledger && (
        <>
          <section
            id="client-ledger-print"
            className="rounded-xl border bg-white p-6"
          >
            <div className="border-b pb-5 text-center">
              <h2 className="text-2xl font-bold">
                STATEMENT OF ACCOUNT
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {formatDate(ledger.period.fromDate)} to{" "}
                {formatDate(ledger.period.toDate)}
              </p>
            </div>

            <div className="my-5">
              <h3 className="text-lg font-bold">
                {ledger.client.companyName}
              </h3>
              <p className="text-sm">
                Client Code: {ledger.client.clientCode || "-"}
              </p>
              <p className="text-sm">
                {ledger.client.billingAddress || ""}
              </p>
              <p className="text-sm">
                {[
                  ledger.client.city,
                  ledger.client.state,
                  ledger.client.pincode,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [
                  "Opening Balance",
                  ledger.summary.openingBalance,
                ],
                [
                  "Total Debit",
                  ledger.summary.totalDebit,
                ],
                [
                  "Total Credit",
                  ledger.summary.totalCredit,
                ],
                [
                  "Closing Balance",
                  ledger.summary.closingBalance,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border bg-slate-50 p-4"
                >
                  <p className="text-xs text-slate-500">
                    {label}
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    {money(value)}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full border-collapse text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    {[
                      "Date",
                      "Particulars",
                      "Reference",
                      "Debit",
                      "Credit",
                      "Balance",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="border px-3 py-3"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  <tr className="bg-amber-50 font-semibold">
                    <td className="border px-3 py-3">-</td>
                    <td className="border px-3 py-3">
                      Opening Balance
                    </td>
                    <td className="border px-3 py-3">-</td>
                    <td className="border px-3 py-3">-</td>
                    <td className="border px-3 py-3">-</td>
                    <td className="border px-3 py-3">
                      {money(ledger.summary.openingBalance)}
                    </td>
                  </tr>

                  {ledger.entries.map((entry) => (
                    <tr key={`${entry.type}-${entry.id}`}>
                      <td className="border px-3 py-3">
                        {formatDate(entry.date)}
                      </td>
                      <td className="border px-3 py-3">
                        {entry.particulars}
                      </td>
                      <td className="border px-3 py-3">
                        {entry.reference}
                      </td>
                      <td className="border px-3 py-3">
                        {entry.debit
                          ? money(entry.debit)
                          : "-"}
                      </td>
                      <td className="border px-3 py-3">
                        {entry.credit
                          ? money(entry.credit)
                          : "-"}
                      </td>
                      <td className="border px-3 py-3 font-semibold">
                        {money(entry.balance)}
                      </td>
                    </tr>
                  ))}

                  <tr className="bg-slate-100 font-bold">
                    <td
                      colSpan={3}
                      className="border px-3 py-3"
                    >
                      Closing Balance
                    </td>
                    <td className="border px-3 py-3">
                      {money(ledger.summary.totalDebit)}
                    </td>
                    <td className="border px-3 py-3">
                      {money(ledger.summary.totalCredit)}
                    </td>
                    <td className="border px-3 py-3">
                      {money(ledger.summary.closingBalance)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mt-6 text-xs text-slate-500">
              Computer-generated statement based on finalized
              invoices and recorded payments. Please verify
              balances against accounting records.
            </p>
          </section>

          <div className="no-print flex flex-wrap gap-3">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-white"
            >
              <Printer size={17} />
              Print Statement
            </button>

            <button
              onClick={exportCSV}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-white"
            >
              <Download size={17} />
              Export Excel CSV
            </button>

            <button
              onClick={loadLedger}
              className="flex items-center gap-2 rounded-lg border px-5 py-2.5"
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          </div>
        </>
      )}

      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 10mm;
          }

          body * {
            visibility: hidden !important;
          }

          #client-ledger-print,
          #client-ledger-print * {
            visibility: visible !important;
          }

          #client-ledger-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 277mm !important;
            max-width: 277mm !important;
            padding: 0 !important;
            border: none !important;
          }

          #client-ledger-print table {
            width: 100%;
            font-size: 10px;
          }

          #client-ledger-print thead {
            display: table-header-group;
          }

          #client-ledger-print tr {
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
