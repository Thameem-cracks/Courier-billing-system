
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, RefreshCw } from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(n || 0));

export default function CreditOutstandingReport() {
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API}/api/credit-payments/outstandings`,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load report.");
      }

      setRecords(result.records || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return records.filter((record) =>
      [
        record.invoiceNumber,
        record.client?.companyName,
        record.client?.clientCode,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [records, search]);

  const total = filtered.reduce(
    (sum, record) => sum + Number(record.outstandingAmount || 0),
    0
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">Credit Outstanding Report</h1>
          <p className="text-sm text-slate-500">
            Unpaid and partially paid invoices
          </p>
        </div>

        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} /> Dashboard
        </button>
      </header>

      {error && (
        <p className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border bg-white p-5">
        <p className="text-sm text-slate-500">
          Total Outstanding — Filtered Records
        </p>
        <p className="mt-2 text-3xl font-bold text-red-700">
          {money(total)}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border bg-white p-5">
        <input
          className="min-w-[250px] flex-1 rounded-lg border px-3 py-2"
          placeholder="Search Client / Invoice"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              {[
                "Invoice",
                "Client",
                "Invoice Amount",
                "Paid",
                "Outstanding",
                "Overdue Days",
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
                  {record.client?.companyName || "-"}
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
                  {record.overdueDays ?? "Due date not set"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!loading && filtered.length === 0 && (
          <p className="p-8 text-center text-slate-500">
            No outstanding invoices found.
          </p>
        )}
      </div>
    </div>
  );
}
