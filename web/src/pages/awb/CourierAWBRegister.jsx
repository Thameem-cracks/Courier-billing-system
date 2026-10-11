
import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import {
  Barcode,
  Plus,
  Layers,
  Search,
  RefreshCw,
  X,
  AlertTriangle,
} from "lucide-react";

const initialForm = {
  courier: "",
  awbNumber: "",
  startNumber: "",
  endNumber: "",
  awbType: "BOTH",
  shipmentType: "ALL",
  batchNumber: "",
  remarks: "",
};

const statusColors = {
  AVAILABLE: "bg-green-100 text-green-700",
  ALLOCATED: "bg-blue-100 text-blue-700",
  BOOKED: "bg-purple-100 text-purple-700",
  CANCELLED: "bg-red-100 text-red-700",
  DAMAGED: "bg-orange-100 text-orange-700",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const PAGE_SIZE = 20;

export default function CourierAWBRegister() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  // Registration
  const [couriers, setCouriers] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [mode, setMode] = useState("SINGLE");
  const [saving, setSaving] = useState(false);

  // AWB list
  const [awbs, setAwbs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Notifications
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterCourier, setFilterCourier] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Status management
  const [statusDialog, setStatusDialog] = useState(null);
  const [statusRemarks, setStatusRemarks] = useState("");
  const [statusError, setStatusError] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const refreshAWBs = () => {
    setRefreshKey((previous) => previous + 1);
  };

  // ===================================================
  // LOAD COURIERS
  // ===================================================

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

  // ===================================================
  // LOAD AWB REGISTER
  // ===================================================

  useEffect(() => {
    let active = true;

    const loadAWBs = async () => {
      try {
        setLoading(true);

        const response = await api.get("/courier-awbs", {
          params: {
            page,
            limit: PAGE_SIZE,
            ...(search.trim() && {
              search: search.trim(),
            }),
            ...(filterCourier && {
              courier: filterCourier,
            }),
            ...(filterStatus && {
              status: filterStatus,
            }),
          },
        });

        if (!active) return;

        const data = response.data;

        setAwbs(data.awbs || []);
        setTotalPages(Math.max(1, data.totalPages || 1));
        setTotal(data.total || 0);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load AWB register."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadAWBs();

    return () => {
      active = false;
    };
  }, [
    page,
    search,
    filterCourier,
    filterStatus,
    refreshKey,
  ]);

  // ===================================================
  // REGISTER SINGLE / BULK AWBs
  // ===================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!form.courier) {
      setError("Please select a courier.");
      return;
    }

    if (mode === "SINGLE" && !form.awbNumber.trim()) {
      setError("Please enter an AWB number.");
      return;
    }

    if (
      mode === "BULK" &&
      (!form.startNumber.trim() || !form.endNumber.trim())
    ) {
      setError("Please enter start and end AWB numbers.");
      return;
    }

    try {
      setSaving(true);

      const common = {
        courier: form.courier,
        awbType: form.awbType,
        shipmentType: form.shipmentType,
        batchNumber: form.batchNumber,
        remarks: form.remarks,
      };

      let response;

      if (mode === "SINGLE") {
        response = await api.post("/courier-awbs", {
          ...common,
          awbNumber: form.awbNumber.trim(),
        });
      } else {
        response = await api.post(
          "/courier-awbs/bulk-range",
          {
            ...common,
            startNumber: form.startNumber.trim(),
            endNumber: form.endNumber.trim(),
          }
        );
      }

      setMessage(
        response.data.message ||
          "AWB registration completed successfully."
      );

      setForm((previous) => ({
        ...initialForm,
        courier: previous.courier,
        awbType: previous.awbType,
        shipmentType: previous.shipmentType,
      }));

      setPage(1);
      refreshAWBs();
    } catch (err) {
      const data = err.response?.data;

      let errorText =
        data?.message || "Unable to register AWB.";

      if (Array.isArray(data?.duplicates)) {
        errorText +=
          " Duplicates: " +
          data.duplicates.slice(0, 10).join(", ");
      }

      setError(errorText);
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // AWB STATUS MANAGEMENT
  // ===================================================

  const openStatusDialog = (awb, status) => {
    if (!isAdmin || awb.status !== "AVAILABLE") {
      return;
    }

    setStatusDialog({ awb, status });
    setStatusRemarks("");
    setStatusError("");
    setError("");
    setMessage("");
  };

  const closeStatusDialog = () => {
    if (updatingStatus) return;

    setStatusDialog(null);
    setStatusRemarks("");
    setStatusError("");
  };

  const handleStatusUpdate = async (event) => {
    event.preventDefault();

    if (!isAdmin || !statusDialog || updatingStatus) {
      return;
    }

    if (!statusRemarks.trim()) {
      setStatusError(
        "Please enter the reason for changing AWB status."
      );
      return;
    }

    try {
      setUpdatingStatus(true);
      setStatusError("");

      const response = await api.patch(
        `/courier-awbs/${statusDialog.awb._id}/status`,
        {
          status: statusDialog.status,
          remarks: statusRemarks.trim(),
        }
      );

      setMessage(
        response.data.message ||
          "AWB status updated successfully."
      );

      setStatusDialog(null);
      setStatusRemarks("");
      refreshAWBs();
    } catch (err) {
      setStatusError(
        err.response?.data?.message ||
          "Unable to update AWB status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setFilterCourier("");
    setFilterStatus("");
    setPage(1);
  };

  // ===================================================
  // FRONTEND
  // ===================================================

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <Barcode className="text-blue-700" />
              Courier AWB Register
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Register and manage courier airwaybill stock.
            </p>
          </div>

          <button
            type="button"
            onClick={refreshAWBs}
            className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {/* REGISTRATION FORM */}

        <div className="rounded-2xl bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setMode("SINGLE");
                setError("");
                setMessage("");
              }}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                mode === "SINGLE"
                  ? "bg-blue-700 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              <Plus size={16} />
              Single AWB
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("BULK");
                setError("");
                setMessage("");
              }}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                mode === "BULK"
                  ? "bg-blue-700 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              <Layers size={16} />
              Bulk Range
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {/* COURIER */}

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Courier *
                </label>

                <select
                  value={form.courier}
                  onChange={(e) =>
                    updateField("courier", e.target.value)
                  }
                  className={inputClass}
                  required
                >
                  <option value="">Select Courier</option>

                  {couriers.map((courier) => (
                    <option
                      key={courier._id}
                      value={courier._id}
                    >
                      {courier.courierName}
                    </option>
                  ))}
                </select>
              </div>

              {/* AWB NUMBER */}

              {mode === "SINGLE" ? (
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    AWB Number *
                  </label>

                  <input
                    value={form.awbNumber}
                    onChange={(e) =>
                      updateField(
                        "awbNumber",
                        e.target.value
                      )
                    }
                    placeholder="Enter AWB Number"
                    className={inputClass}
                    required
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Start AWB Number *
                    </label>

                    <input
                      value={form.startNumber}
                      onChange={(e) =>
                        updateField(
                          "startNumber",
                          e.target.value
                        )
                      }
                      placeholder="100001"
                      className={inputClass}
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      End AWB Number *
                    </label>

                    <input
                      value={form.endNumber}
                      onChange={(e) =>
                        updateField(
                          "endNumber",
                          e.target.value
                        )
                      }
                      placeholder="100100"
                      className={inputClass}
                      required
                    />
                  </div>
                </>
              )}

              {/* AWB TYPE */}

              <div>
                <label className="mb-1 block text-sm font-medium">
                  AWB Type
                </label>

                <select
                  value={form.awbType}
                  onChange={(e) =>
                    updateField("awbType", e.target.value)
                  }
                  className={inputClass}
                >
                  <option value="BOTH">BOTH</option>
                  <option value="WALK_IN">WALK-IN</option>
                  <option value="CREDIT">CREDIT</option>
                </select>
              </div>

              {/* SHIPMENT TYPE */}

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Shipment Type
                </label>

                <select
                  value={form.shipmentType}
                  onChange={(e) =>
                    updateField(
                      "shipmentType",
                      e.target.value
                    )
                  }
                  className={inputClass}
                >
                  <option value="ALL">ALL</option>
                  <option value="DOCUMENT">DOCUMENT</option>
                  <option value="NON_DOCUMENT">
                    NON DOCUMENT
                  </option>
                  <option value="PARCEL">PARCEL</option>
                </select>
              </div>

              {/* BATCH */}

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Batch Number
                </label>

                <input
                  value={form.batchNumber}
                  onChange={(e) =>
                    updateField(
                      "batchNumber",
                      e.target.value
                    )
                  }
                  placeholder="Example: BATCH-001"
                  className={inputClass}
                />
              </div>

              {/* REMARKS */}

              <div className="md:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-sm font-medium">
                  Remarks
                </label>

                <textarea
                  value={form.remarks}
                  onChange={(e) =>
                    updateField("remarks", e.target.value)
                  }
                  rows={2}
                  className={inputClass}
                  placeholder="Optional remarks"
                />
              </div>
            </div>

            {/* NOTIFICATIONS */}

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {message && (
              <div
                role="status"
                className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700"
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-5 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : mode === "SINGLE"
                ? "Register AWB"
                : "Register AWB Range"}
            </button>
          </form>
        </div>

        {/* FILTERS */}

        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Search size={18} />
              AWB Register
            </h2>

            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              Reset Filters
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search AWB Number"
              className={inputClass}
            />

            <select
              value={filterCourier}
              onChange={(e) => {
                setFilterCourier(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All Couriers</option>

              {couriers.map((courier) => (
                <option
                  key={courier._id}
                  value={courier._id}
                >
                  {courier.courierName}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All Statuses</option>
              <option value="AVAILABLE">AVAILABLE</option>
              <option value="ALLOCATED">ALLOCATED</option>
              <option value="BOOKED">BOOKED</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="DAMAGED">DAMAGED</option>
            </select>
          </div>
        </div>

        {/* AWB TABLE */}

        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-900 text-white">
                <tr>
                  {[
                    "S.No",
                    "Courier",
                    "AWB Number",
                    "AWB Type",
                    "Shipment Type",
                    "Batch",
                    "Status",
                    "Received Date",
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
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="p-8 text-center text-slate-500"
                    >
                      Loading AWBs...
                    </td>
                  </tr>
                ) : awbs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="p-8 text-center text-slate-500"
                    >
                      No AWBs found.
                    </td>
                  </tr>
                ) : (
                  awbs.map((awb, index) => (
                    <tr
                      key={awb._id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        {(page - 1) * PAGE_SIZE + index + 1}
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
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            statusColors[awb.status] ||
                            "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {awb.status}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {awb.receivedDate
                          ? new Date(
                              awb.receivedDate
                            ).toLocaleDateString("en-IN")
                          : "-"}
                      </td>

                      {/* ADMIN STATUS ACTIONS */}

                      <td className="px-4 py-3">
                        {isAdmin &&
                        awb.status === "AVAILABLE" ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openStatusDialog(
                                  awb,
                                  "CANCELLED"
                                )
                              }
                              className="rounded-lg bg-red-100 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-200"
                            >
                              Cancel AWB
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                openStatusDialog(
                                  awb,
                                  "DAMAGED"
                                )
                              }
                              className="rounded-lg bg-orange-100 px-3 py-2 text-xs font-semibold text-orange-700 hover:bg-orange-200"
                            >
                              Mark Damaged
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            —
                          </span>
                        )}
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
              Total AWBs: {total}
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

      {/* STATUS CONFIRMATION DIALOG */}

      {statusDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="presentation"
        >
          <form
            onSubmit={handleStatusUpdate}
            role="dialog"
            aria-modal="true"
            aria-labelledby="awb-status-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="awb-status-title"
                className="text-xl font-bold text-slate-900"
              >
                Confirm AWB Status
              </h2>

              <button
                type="button"
                onClick={closeStatusDialog}
                disabled={updatingStatus}
                aria-label="Close dialog"
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-4 rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-600">
                AWB Number
              </p>

              <p className="font-bold text-slate-900">
                {statusDialog.awb.awbNumber}
              </p>

              <p className="mt-3 text-sm text-slate-600">
                New Status
              </p>

              <p className="font-bold text-red-700">
                {statusDialog.status}
              </p>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle
                size={18}
                className="mt-0.5 shrink-0"
              />
              <span>
                This action cannot be reversed through the
                AWB Register.
              </span>
            </div>

            <label
              htmlFor="awb-status-remarks"
              className="mt-5 block text-sm font-semibold"
            >
              Reason / Remarks *
            </label>

            <textarea
              id="awb-status-remarks"
              value={statusRemarks}
              onChange={(e) =>
                setStatusRemarks(e.target.value)
              }
              required
              rows={3}
              maxLength={500}
              placeholder="Enter reason for changing AWB status"
              className={`${inputClass} mt-2`}
            />

            {statusError && (
              <p
                role="alert"
                className="mt-3 text-sm text-red-600"
              >
                {statusError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeStatusDialog}
                disabled={updatingStatus}
                className="rounded-lg border px-4 py-2 text-sm font-semibold"
              >
                Back
              </button>

              <button
                type="submit"
                disabled={
                  updatingStatus || !statusRemarks.trim()
                }
                className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                  statusDialog.status === "DAMAGED"
                    ? "bg-orange-600 hover:bg-orange-700"
                    : "bg-red-700 hover:bg-red-800"
                }`}
              >
                {updatingStatus
                  ? "Updating..."
                  : `Confirm ${statusDialog.status}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
