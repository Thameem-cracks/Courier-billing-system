
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Barcode,
  Plus,
  Search,
  RefreshCw,
  X,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Ban,
  PackageCheck,
  Package,
  Building2,
} from "lucide-react";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 " +
  "text-sm text-slate-800 outline-none focus:border-blue-500 " +
  "focus:ring-2 focus:ring-blue-100";

const getId = (value) =>
  typeof value === "object" && value !== null
    ? value._id || ""
    : value || "";

const getCourierName = (courier) => {
  if (!courier) return "-";
  if (typeof courier === "string") return courier;

  return (
    courier.courierName ||
    courier.name ||
    courier.companyName ||
    "-"
  );
};

const getClientName = (client) => {
  if (!client) return "-";
  if (typeof client === "string") return client;

  return [
    client.clientCode,
    client.companyName,
  ]
    .filter(Boolean)
    .join(" - ");
};

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("token");

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      `Unexpected server response (${response.status}). Check the API route.`
    );
  }

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || `Request failed (${response.status}).`
    );
  }

  return result;
}

function AllocationModal({
  clients,
  couriers,
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState({
    client: "",
    courier: "",
    awbNumbers: "",
    remarks: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  const parsedAWBs = useMemo(() => {
    return form.awbNumbers
      .split(/[\n,;\t]+/)
      .map((value) => value.trim().toUpperCase())
      .filter(Boolean);
  }, [form.awbNumbers]);

  const uniqueCount = new Set(parsedAWBs).size;
  const duplicateCount = parsedAWBs.length - uniqueCount;

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    setError("");

    if (!form.client || !form.courier) {
      setError("Select both credit client and courier.");
      return;
    }

    if (parsedAWBs.length === 0) {
      setError("Enter at least one AWB number.");
      return;
    }

    if (duplicateCount > 0) {
      setError(
        "Duplicate AWB numbers found. Remove duplicates before saving."
      );
      return;
    }

    try {
      setSaving(true);

      const result = await apiRequest(
        "/api/client-awbs/allocate",
        {
          method: "POST",
          body: JSON.stringify({
            client: form.client,
            courier: form.courier,
            awbNumbers: parsedAWBs,
            remarks: form.remarks.trim(),
          }),
        }
      );

      onSaved(
        result.message ||
          `${parsedAWBs.length} AWBs allocated successfully.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Allocate Client AWBs"
        className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="text-xl font-bold">
              Allocate Client AWBs
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Assign AWB numbers to a credit client.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <X size={21} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 p-5">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} className="shrink-0" />
                {error}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-sm font-medium">
                  Credit Client *
                </span>

                <select
                  name="client"
                  value={form.client}
                  onChange={updateField}
                  disabled={saving}
                  required
                  className={inputClass}
                >
                  <option value="">Select Credit Client</option>

                  {clients
                    .filter((client) => client.status === "ACTIVE")
                    .map((client) => (
                      <option
                        key={client._id}
                        value={client._id}
                      >
                        {getClientName(client)}
                      </option>
                    ))}
                </select>
              </label>

              <label>
                <span className="mb-1.5 block text-sm font-medium">
                  Courier *
                </span>

                <select
                  name="courier"
                  value={form.courier}
                  onChange={updateField}
                  disabled={saving}
                  required
                  className={inputClass}
                >
                  <option value="">Select Courier</option>

                  {couriers.map((courier) => (
                    <option
                      key={courier._id}
                      value={courier._id}
                    >
                      {getCourierName(courier)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                AWB Numbers *
              </span>

              <textarea
                name="awbNumbers"
                value={form.awbNumbers}
                onChange={updateField}
                disabled={saving}
                rows={9}
                required
                placeholder={
                  "FEN123010\nFEN123011\nFEN123012\nFEN123013"
                }
                className={inputClass}
              />

              <p className="mt-2 text-xs text-slate-500">
                Enter one AWB per line, or separate AWBs with
                commas. You can paste a column from Excel.
              </p>
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  Entered AWBs
                </p>
                <p className="mt-1 text-xl font-bold">
                  {parsedAWBs.length}
                </p>
              </div>

              <div className="rounded-lg bg-green-50 p-3">
                <p className="text-xs text-green-700">
                  Unique AWBs
                </p>
                <p className="mt-1 text-xl font-bold text-green-700">
                  {uniqueCount}
                </p>
              </div>

              <div className="rounded-lg bg-red-50 p-3">
                <p className="text-xs text-red-700">
                  Duplicates
                </p>
                <p className="mt-1 text-xl font-bold text-red-700">
                  {duplicateCount}
                </p>
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Remarks
              </span>

              <textarea
                name="remarks"
                value={form.remarks}
                onChange={updateField}
                disabled={saving}
                rows={3}
                placeholder="Optional allocation remarks"
                className={inputClass}
              />
            </label>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              AWB numbers must not already be allocated to another
              client. Before live use, this allocation process
              must also be linked to your existing Courier AWB
              Register to verify stock availability.
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t p-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border px-5 py-2.5 text-sm font-semibold"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Save size={17} />
              )}

              {saving ? "Allocating..." : "Allocate AWBs"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ClientAWBRegister() {
  const navigate = useNavigate();

  const [awbs, setAwbs] = useState([]);
  const [clients, setClients] = useState([]);
  const [couriers, setCouriers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("ALL");
  const [courierFilter, setCourierFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showModal, setShowModal] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);

  const loadData = useCallback(async (signal) => {
    try {
      setLoading(true);
      setError("");

      const [awbResult, clientResult, courierResult] =
        await Promise.all([
          apiRequest("/api/client-awbs", { signal }),
          apiRequest("/api/credit-clients", { signal }),
          apiRequest("/api/couriers", { signal }),
        ]);

      if (signal?.aborted) return;

      setAwbs(
        Array.isArray(awbResult.awbs)
          ? awbResult.awbs
          : []
      );

      setClients(
        Array.isArray(clientResult.clients)
          ? clientResult.clients
          : []
      );

      const courierList =
        courierResult.couriers ||
        courierResult.data ||
        [];

      setCouriers(
        Array.isArray(courierList) ? courierList : []
      );
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    loadData(controller.signal);

    return () => controller.abort();
  }, [loadData]);

  const filteredAWBs = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return awbs.filter((awb) => {
      const searchable = [
        awb.awbNumber,
        getClientName(awb.client),
        getCourierName(awb.courier),
        awb.remarks,
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!keyword || searchable.includes(keyword)) &&
        (clientFilter === "ALL" ||
          getId(awb.client) === clientFilter) &&
        (courierFilter === "ALL" ||
          getId(awb.courier) === courierFilter) &&
        (statusFilter === "ALL" ||
          awb.status === statusFilter)
      );
    });
  }, [
    awbs,
    search,
    clientFilter,
    courierFilter,
    statusFilter,
  ]);

  const summary = useMemo(
    () => ({
      total: awbs.length,
      available: awbs.filter(
        (awb) => awb.status === "AVAILABLE"
      ).length,
      used: awbs.filter(
        (awb) => awb.status === "USED"
      ).length,
      cancelled: awbs.filter(
        (awb) => awb.status === "CANCELLED"
      ).length,
    }),
    [awbs]
  );

  const handleAllocated = async (message) => {
    setShowModal(false);
    setSuccess(message);
    await loadData();
  };

  const cancelAWB = async (awb) => {
    if (awb.status !== "AVAILABLE") return;

    const confirmed = window.confirm(
      `Cancel allocation for AWB ${awb.awbNumber}?`
    );

    if (!confirmed) return;

    try {
      setCancellingId(awb._id);
      setError("");
      setSuccess("");

      const result = await apiRequest(
        `/api/client-awbs/${awb._id}/cancel`,
        { method: "PATCH" }
      );

      setSuccess(
        result.message || "AWB allocation cancelled."
      );

      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case "AVAILABLE":
        return "bg-green-100 text-green-700";
      case "USED":
        return "bg-blue-100 text-blue-700";
      case "CANCELLED":
        return "bg-red-100 text-red-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  return (
    <div className="w-full min-w-0 space-y-5 pb-8">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <Barcode size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold md:text-2xl">
              Client AWB Register
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Allocate and manage credit client AWB numbers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus size={17} />
            Allocate AWBs
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft size={17} />
            Dashboard
          </button>
        </div>
      </div>

      {/* MESSAGES */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 size={18} className="shrink-0" />
          {success}
        </div>
      )}

      {/* SUMMARY */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Allocated",
            value: summary.total,
            icon: Barcode,
            color: "text-blue-600",
          },
          {
            label: "Available AWBs",
            value: summary.available,
            icon: Package,
            color: "text-green-600",
          },
          {
            label: "Used AWBs",
            value: summary.used,
            icon: PackageCheck,
            color: "text-indigo-600",
          },
          {
            label: "Cancelled AWBs",
            value: summary.cancelled,
            icon: Ban,
            color: "text-red-600",
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-xl border bg-white p-5 shadow-sm"
            >
              <div>
                <p className="text-sm text-slate-500">
                  {item.label}
                </p>

                <p className="mt-2 text-2xl font-bold">
                  {item.value}
                </p>
              </div>

              <div className={`rounded-xl bg-slate-50 p-3 ${item.color}`}>
                <Icon size={24} />
              </div>
            </div>
          );
        })}
      </div>

      {/* FILTERS */}
      <div className="grid gap-3 rounded-xl border bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-4">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-3 text-slate-400"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search AWB / Client..."
            className={`${inputClass} pl-10`}
          />
        </div>

        <select
          value={clientFilter}
          onChange={(event) => setClientFilter(event.target.value)}
          className={inputClass}
        >
          <option value="ALL">All Credit Clients</option>

          {clients.map((client) => (
            <option key={client._id} value={client._id}>
              {getClientName(client)}
            </option>
          ))}
        </select>

        <select
          value={courierFilter}
          onChange={(event) => setCourierFilter(event.target.value)}
          className={inputClass}
        >
          <option value="ALL">All Couriers</option>

          {couriers.map((courier) => (
            <option key={courier._id} value={courier._id}>
              {getCourierName(courier)}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className={inputClass}
        >
          <option value="ALL">All Statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="USED">Used</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {/* AWB TABLE */}
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-slate-800 text-white">
              <tr>
                {[
                  "S.No",
                  "AWB Number",
                  "Credit Client",
                  "Courier",
                  "Allocated Date",
                  "Used Date",
                  "Status",
                  "Remarks",
                  "Action",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="whitespace-nowrap px-4 py-3"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="p-10 text-center text-slate-500"
                  >
                    Loading Client AWBs...
                  </td>
                </tr>
              ) : filteredAWBs.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="p-10 text-center text-slate-500"
                  >
                    No Client AWBs found.
                  </td>
                </tr>
              ) : (
                filteredAWBs.map((awb, index) => (
                  <tr
                    key={awb._id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-3">
                      {index + 1}
                    </td>

                    <td className="px-4 py-3 font-bold text-blue-700">
                      {awb.awbNumber}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Building2
                          size={15}
                          className="text-slate-400"
                        />
                        {getClientName(awb.client)}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {getCourierName(awb.courier)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      {awb.allocatedAt
                        ? new Date(
                            awb.allocatedAt
                          ).toLocaleDateString("en-IN")
                        : "-"}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      {awb.usedAt
                        ? new Date(
                            awb.usedAt
                          ).toLocaleDateString("en-IN")
                        : "-"}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                          awb.status
                        )}`}
                      >
                        {awb.status}
                      </span>
                    </td>

                    <td className="max-w-[240px] truncate px-4 py-3">
                      {awb.remarks || "-"}
                    </td>

                    <td className="px-4 py-3">
                      {awb.status === "AVAILABLE" ? (
                        <button
                          type="button"
                          onClick={() => cancelAWB(awb)}
                          disabled={cancellingId === awb._id}
                          title="Cancel AWB Allocation"
                          className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          {cancellingId === awb._id ? (
                            <Loader2
                              size={15}
                              className="animate-spin"
                            />
                          ) : (
                            <Ban size={15} />
                          )}
                          Cancel
                        </button>
                      ) : (
                        <span className="text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t px-4 py-3 text-sm text-slate-500">
          Showing {filteredAWBs.length} of {awbs.length} AWBs
        </div>
      </div>

      {/* ALLOCATION MODAL */}
      {showModal && (
        <AllocationModal
          clients={clients}
          couriers={couriers}
          onClose={() => setShowModal(false)}
          onSaved={handleAllocated}
        />
      )}
    </div>
  );
}
