
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, Search, RefreshCw, Printer,
  Download, Plus, FilterX, Loader2,
} from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

function dateOnly(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function displayDate(value) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function apiGet(path, signal) {
  const token = localStorage.getItem("token");

  const response = await fetch(`${API}${path}`, {
    signal,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Unable to load bookings.");
  }

  return result;
}

function exportCSV(bookings) {
  const headings = [
    "Booking Number",
    "Booking Date",
    "AWB Number",
    "Credit Client",
    "Courier",
    "Sender",
    "Receiver",
    "Receiver Mobile",
    "Destination",
    "Shipment Type",
    "Mode",
    "Weight Grams",
    "Pieces",
    "Freight",
    "Fuel Surcharge",
    "GST",
    "Total Amount",
    "Booking Status",
  ];

  const rows = bookings.map((b) => [
    b.bookingNumber,
    dateOnly(b.bookingDate),
    b.awbNumber,
    b.client?.companyName || "",
    b.courier?.courierName || b.courier?.name || "",
    b.sender?.name || "",
    b.receiver?.name || "",
    b.receiver?.mobile || "",
    b.destination,
    b.shipmentType,
    b.mode,
    b.weightGrams,
    b.pieces,
    b.charges?.freight || 0,
    b.charges?.fuelSurcharge || 0,
    b.charges?.gstAmount || 0,
    b.charges?.totalAmount || 0,
    b.bookingStatus,
  ]);

  const csv = [headings, ...rows]
    .map((row) =>
      row.map((value) => {
        let text = String(value ?? "");
        if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
        return `"${text.replace(/"/g, '""')}"`;
      }).join(",")
    )
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Credit_Booking_Register_${dateOnly(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CreditBookingRegister() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [courierFilter, setCourierFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");

      try {
        const result = await apiGet(
          "/api/credit-bookings",
          controller.signal
        );

        if (!controller.signal.aborted) {
          setBookings(result.bookings || []);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [reloadKey]);

  const clients = useMemo(() => {
    const map = new Map();

    bookings.forEach((b) => {
      if (b.client?._id) {
        map.set(b.client._id, b.client.companyName);
      }
    });

    return [...map.entries()].sort((a, b) =>
      String(a[1]).localeCompare(String(b[1]))
    );
  }, [bookings]);

  const couriers = useMemo(() => {
    const map = new Map();

    bookings.forEach((b) => {
      if (b.courier?._id) {
        map.set(
          b.courier._id,
          b.courier.courierName ||
          b.courier.name ||
          "Courier"
        );
      }
    });

    return [...map.entries()].sort((a, b) =>
      String(a[1]).localeCompare(String(b[1]))
    );
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return bookings.filter((b) => {
      const searchable = [
        b.bookingNumber,
        b.awbNumber,
        b.client?.companyName,
        b.courier?.courierName,
        b.courier?.name,
        b.receiver?.name,
        b.receiver?.mobile,
        b.sender?.name,
        b.destination,
      ].filter(Boolean).join(" ").toLowerCase();

      const date = dateOnly(b.bookingDate);

      return (
        (!q || searchable.includes(q)) &&
        (!clientFilter || b.client?._id === clientFilter) &&
        (!courierFilter || b.courier?._id === courierFilter) &&
        (!statusFilter || b.bookingStatus === statusFilter) &&
        (!fromDate || date >= fromDate) &&
        (!toDate || date <= toDate)
      );
    });
  }, [
    bookings, search, clientFilter, courierFilter,
    statusFilter, fromDate, toDate,
  ]);

  // Billing totals exclude cancelled bookings.
  const totals = useMemo(() => {
    const active = filtered.filter(
      (b) => b.bookingStatus !== "CANCELLED"
    );

    return active.reduce(
      (acc, b) => {
        acc.count += 1;
        acc.freight += Number(b.charges?.freight || 0);
        acc.fuel += Number(b.charges?.fuelSurcharge || 0);
        acc.gst += Number(b.charges?.gstAmount || 0);
        acc.total += Number(b.charges?.totalAmount || 0);
        return acc;
      },
      { count: 0, freight: 0, fuel: 0, gst: 0, total: 0 }
    );
  }, [filtered]);

  function resetFilters() {
    setSearch("");
    setClientFilter("");
    setCourierFilter("");
    setStatusFilter("");
    setFromDate("");
    setToDate("");
  }

  const fieldClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2.5 " +
    "text-sm outline-none focus:border-blue-500";

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Credit Booking Register
          </h1>
          <p className="text-sm text-slate-500">
            Credit shipment history, billing summary and printing
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate("/booking/credit")}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm text-white"
          >
            <Plus size={17} /> New Credit Booking
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm text-white"
          >
            <ArrowLeft size={17} /> Dashboard
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ["Active Bookings", totals.count],
          ["Freight", money(totals.freight)],
          ["Fuel Surcharge", money(totals.fuel)],
          ["GST", money(totals.gst)],
          ["Total Billing", money(totals.total)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 break-words text-xl font-bold text-slate-800">
              {value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Search & Filters</h2>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <label className="relative block">
            <Search
              size={17}
              className="absolute left-3 top-3 text-slate-400"
            />
            <input
              className={`${fieldClass} pl-10`}
              placeholder="Booking / AWB / Receiver / Mobile"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <select
            className={fieldClass}
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
          >
            <option value="">All Credit Clients</option>
            {clients.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>

          <select
            className={fieldClass}
            value={courierFilter}
            onChange={(e) => setCourierFilter(e.target.value)}
          >
            <option value="">All Couriers</option>
            {couriers.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>

          <select
            className={fieldClass}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Booking Statuses</option>
            <option value="BOOKED">Booked</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">
              From Date
            </span>
            <input
              type="date"
              className={fieldClass}
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">
              To Date
            </span>
            <input
              type="date"
              className={fieldClass}
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setReloadKey((n) => n + 1)}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm text-white disabled:opacity-50"
          >
            {loading
              ? <Loader2 size={17} className="animate-spin" />
              : <RefreshCw size={17} />}
            Refresh
          </button>

          <button
            type="button"
            onClick={resetFilters}
            className="flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm"
          >
            <FilterX size={17} /> Clear Filters
          </button>

          <button
            type="button"
            onClick={() => exportCSV(filtered)}
            disabled={!filtered.length}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm text-white disabled:opacity-50"
          >
            <Download size={17} /> Export CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={!filtered.length}
            className="flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2.5 text-sm text-white disabled:opacity-50"
          >
            <Printer size={17} /> Print Register
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-500">
          Showing {filtered.length} of {bookings.length} bookings.
          Billing totals exclude cancelled bookings.
        </p>
      </section>

      <section
        id="credit-register-print"
        className="overflow-hidden rounded-xl border bg-white shadow-sm"
      >
        <div className="border-b p-4">
          <h2 className="font-bold text-slate-800">
            Credit Booking Details
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                {[
                  "S.No", "Booking No", "Date", "AWB Number",
                  "Credit Client", "Courier", "Receiver",
                  "Destination", "Weight", "Pieces",
                  "Freight", "GST", "Total", "Status", "Print",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="whitespace-nowrap border-b px-4 py-3 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y">
              {filtered.map((b, index) => (
                <tr key={b._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">{index + 1}</td>

                  <td className="whitespace-nowrap px-4 py-3 font-semibold">
                    {b.bookingNumber}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {displayDate(b.bookingDate)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 font-medium">
                    {b.awbNumber}
                  </td>

                  <td className="px-4 py-3">
                    {b.client?.companyName || "-"}
                  </td>

                  <td className="px-4 py-3">
                    {b.courier?.courierName ||
                      b.courier?.name || "-"}
                  </td>

                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {b.receiver?.name || "-"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {b.receiver?.mobile || ""}
                    </p>
                  </td>

                  <td className="px-4 py-3">
                    {b.destination || "-"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {b.weightGrams} g
                  </td>

                  <td className="px-4 py-3">
                    {b.pieces}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {money(b.charges?.freight)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {money(b.charges?.gstAmount)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 font-bold">
                    {money(b.charges?.totalAmount)}
                  </td>

                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        b.bookingStatus === "CANCELLED"
                          ? "bg-red-100 text-red-700"
                          : "bg-green-100 text-green-700"
                      }`}
                    >
                      {b.bookingStatus || "BOOKED"}
                    </span>
                  </td>

                  <td className="print-action px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/booking/credit-print/${b._id}`)
                      }
                      className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs text-white"
                    >
                      <Printer size={15} /> Print
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>

            {filtered.length > 0 && (
              <tfoot className="bg-slate-100 font-bold">
                <tr>
                  <td colSpan={10} className="px-4 py-4 text-right">
                    Active Booking Totals
                  </td>
                  <td className="px-4 py-4">
                    {money(totals.freight)}
                  </td>
                  <td className="px-4 py-4">
                    {money(totals.gst)}
                  </td>
                  <td className="px-4 py-4">
                    {money(totals.total)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>

          {!loading && filtered.length === 0 && (
            <p className="p-10 text-center text-slate-500">
              No Credit Bookings found for the selected filters.
            </p>
          )}

          {loading && (
            <p className="p-10 text-center text-slate-500">
              Loading Credit Bookings...
            </p>
          )}
        </div>
      </section>

      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm;
          }

          body * {
            visibility: hidden !important;
          }

          #credit-register-print,
          #credit-register-print * {
            visibility: visible !important;
          }

          #credit-register-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            overflow: visible !important;
            border: none !important;
            box-shadow: none !important;
          }

          #credit-register-print > div {
            overflow: visible !important;
          }

          #credit-register-print table {
            width: 100% !important;
            min-width: 0 !important;
            font-size: 7px !important;
          }

          #credit-register-print th,
          #credit-register-print td {
            padding: 4px !important;
            white-space: normal !important;
            overflow-wrap: anywhere !important;
          }

          .print-action {
            display: none !important;
          }

          thead {
            display: table-header-group;
          }

          tr {
            break-inside: avoid;
          }
        }
      `}</style>
    </div>
  );
}
