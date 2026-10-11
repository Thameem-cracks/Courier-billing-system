
import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import {
  Barcode,
  PackageCheck,
  Package,
  Clock3,
  Ban,
  AlertTriangle,
  RefreshCw,
  Search,
} from "lucide-react";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const initialTotals = {
  total: 0,
  available: 0,
  allocated: 0,
  booked: 0,
  cancelled: 0,
  damaged: 0,
};

const cards = [
  { key: "total", title: "Total AWBs", icon: Barcode },
  {
    key: "available",
    title: "Available",
    icon: PackageCheck,
  },
  { key: "allocated", title: "Allocated", icon: Clock3 },
  { key: "booked", title: "Booked", icon: Package },
  { key: "cancelled", title: "Cancelled", icon: Ban },
  {
    key: "damaged",
    title: "Damaged",
    icon: AlertTriangle,
  },
];

export default function AvailableAWBs() {
  const [couriers, setCouriers] = useState([]);
  const [totals, setTotals] = useState(initialTotals);
  const [summary, setSummary] = useState([]);
  const [awbs, setAwbs] = useState([]);

  const [courier, setCourier] = useState("");
  const [awbType, setAwbType] = useState("");
  const [shipmentType, setShipmentType] = useState("");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");

  // Load active couriers
  useEffect(() => {
    let active = true;

    const loadCouriers = async () => {
      try {
        const response = await api.get("/couriers");
        const data = response.data;

        const list = Array.isArray(data)
          ? data
          : data.couriers || data.data || [];

        if (active) {
          setCouriers(
            list.filter((item) => item.isActive !== false)
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load couriers."
          );
        }
      }
    };

    loadCouriers();

    return () => {
      active = false;
    };
  }, []);

  // Load stock summary
  useEffect(() => {
    let active = true;

    const loadSummary = async () => {
      try {
        const response = await api.get("/awb-stock/summary");

        if (active) {
          setTotals(response.data.totals || initialTotals);
          setSummary(response.data.summary || []);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load AWB stock summary."
          );
        }
      }
    };

    loadSummary();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  // Load available AWBs
  useEffect(() => {
    let active = true;

    const loadAvailable = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/awb-stock/available", {
          params: {
            page,
            limit: 20,
            ...(courier && { courier }),
            ...(awbType && { awbType }),
            ...(shipmentType && { shipmentType }),
            ...(search.trim() && { search: search.trim() }),
          },
        });

        if (active) {
          const data = response.data;

          setAwbs(data.awbs || []);
          setTotal(data.total || 0);
          setTotalPages(Math.max(1, data.totalPages || 1));
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load available AWBs."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadAvailable();

    return () => {
      active = false;
    };
  }, [
    page,
    courier,
    awbType,
    shipmentType,
    search,
    refreshKey,
  ]);

  const refresh = () => {
    setRefreshKey((current) => current + 1);
  };

  const resetFilters = () => {
    setCourier("");
    setAwbType("");
    setShipmentType("");
    setSearch("");
    setPage(1);
  };

  const selectedCourierSummary = courier
    ? summary.filter(
        (item) => String(item.courierId) === courier
      )
    : summary;

  const courierAvailable = selectedCourierSummary
    .filter((item) => item.status === "AVAILABLE")
    .reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <Barcode className="text-blue-700" />
              Available AWB Stock
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Monitor courier airwaybill inventory and available stock.
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {/* SUMMARY CARDS */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {cards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.key}
                className="rounded-xl bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500">
                    {card.title}
                  </p>
                  <Icon size={18} className="text-blue-600" />
                </div>

                <p className="mt-3 text-2xl font-bold text-slate-900">
                  {Number(totals[card.key] || 0).toLocaleString(
                    "en-IN"
                  )}
                </p>
              </div>
            );
          })}
        </div>

        {/* FILTERS */}
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Search size={18} />
              Search Available AWBs
            </h2>

            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              Reset Filters
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <select
              value={courier}
              onChange={(e) => {
                setCourier(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All Couriers</option>
              {couriers.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.courierName}
                </option>
              ))}
            </select>

            <select
              value={awbType}
              onChange={(e) => {
                setAwbType(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All AWB Types</option>
              <option value="WALK_IN">Walk-in / Both</option>
              <option value="CREDIT">Credit / Both</option>
            </select>

            <select
              value={shipmentType}
              onChange={(e) => {
                setShipmentType(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All Shipment Types</option>
              <option value="DOCUMENT">Document / All</option>
              <option value="NON_DOCUMENT">
                Non-document / All
              </option>
              <option value="PARCEL">Parcel / All</option>
            </select>

            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search AWB Number"
              className={inputClass}
            />
          </div>

          <p className="mt-4 text-sm text-slate-600">
            Available AWBs for selected courier:
            <span className="ml-2 font-bold text-blue-700">
              {courierAvailable.toLocaleString("en-IN")}
            </span>
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Summary cards show stock across all couriers.
            The courier count above follows the courier filter.
            Other filters apply to the table below.
          </p>
        </div>

        {/* AVAILABLE AWB TABLE */}
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="border-b px-5 py-4">
            <h2 className="text-lg font-bold text-slate-900">
              Available AWB List
            </h2>
            <p className="text-sm text-slate-500">
              Matching available AWBs: {total}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-900 text-white">
                <tr>
                  {[
                    "S.No",
                    "Courier",
                    "AWB Number",
                    "AWB Type",
                    "Shipment Type",
                    "Batch",
                    "Received Date",
                    "Status",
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
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="p-8 text-center text-slate-500"
                    >
                      Loading available AWBs...
                    </td>
                  </tr>
                ) : awbs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="p-8 text-center text-slate-500"
                    >
                      No available AWBs found.
                    </td>
                  </tr>
                ) : (
                  awbs.map((awb, index) => (
                    <tr
                      key={awb._id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        {(page - 1) * 20 + index + 1}
                      </td>

                      <td className="px-4 py-3">
                        {awb.courier?.courierName || "-"}
                      </td>

                      <td className="px-4 py-3 font-semibold">
                        {awb.awbNumber}
                      </td>

                      <td className="px-4 py-3">
                        {awb.awbType}
                      </td>

                      <td className="px-4 py-3">
                        {awb.shipmentType}
                      </td>

                      <td className="px-4 py-3">
                        {awb.batchNumber || "-"}
                      </td>

                      <td className="px-4 py-3">
                        {awb.receivedDate
                          ? new Date(
                              awb.receivedDate
                            ).toLocaleDateString("en-IN")
                          : "-"}
                      </td>

                      <td className="px-4 py-3">
                        <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-700">
                          {awb.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">
            <p className="text-sm text-slate-500">
              Total matching AWBs: {total}
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() =>
                  setPage((current) => current - 1)
                }
                className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-sm font-semibold">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() =>
                  setPage((current) => current + 1)
                }
                className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
