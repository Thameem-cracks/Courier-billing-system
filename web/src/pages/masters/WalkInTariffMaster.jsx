
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Edit3,
  CheckCircle2,
  XCircle,
  X,
  Package,
  Plane,
  Truck,
  Calculator,
  IndianRupee,
  AlertCircle,
} from "lucide-react";
import api from "../../services/api";

// =====================================================
// CONFIGURATION
// =====================================================

const SHIPMENT_TYPES = [
  { value: "DOCUMENT", label: "Document" },
  { value: "NON_DOCUMENT", label: "Non Document" },
  { value: "PARCEL", label: "Parcel" },
];

const MODES = [
  { value: "AIR", label: "Air" },
  { value: "SURFACE", label: "Surface" },
];

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const emptyForm = () => ({
  courier: "",
  tariffName: "",
  destination: "",
  shipmentType: "DOCUMENT",
  mode: "AIR",
  startingWeight: "1",
  endingWeight: "500",
  baseRate: "",
  minimumCharge: "0",
  fuelSurchargePercent: "0",
  gstPercent: "18",
  effectiveFrom: getToday(),
  effectiveTo: "",
  remarks: "",
});

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const weightLabel = (grams) => {
  const value = Number(grams || 0);
  return value >= 1000
    ? `${Number((value / 1000).toFixed(3))} kg`
    : `${value} g`;
};

const dateInput = (value) => {
  if (!value) return "";
  return String(value).slice(0, 10);
};

const dateLabel = (value) => {
  if (!value) return "Open";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-IN");
};

const errorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  fallback;

const normalize = (value) =>
  String(value || "").trim().toUpperCase();

const getCourierId = (tariff) =>
  typeof tariff.courier === "object"
    ? tariff.courier?._id
    : tariff.courier;

const datesOverlap = (aFrom, aTo, bFrom, bTo) => {
  const startA = dateInput(aFrom);
  const startB = dateInput(bFrom);
  const endA = aTo ? dateInput(aTo) : "9999-12-31";
  const endB = bTo ? dateInput(bTo) : "9999-12-31";

  return startA <= endB && startB <= endA;
};

// =====================================================
// SMALL UI COMPONENTS
// =====================================================

function StatCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {title}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {value}
          </p>
        </div>
        <div className="rounded-xl bg-slate-100 p-3 text-slate-700">
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, hint }) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 block text-sm font-semibold text-slate-700">
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

function InputField({
  label,
  hint,
  type = "text",
  ...props
}) {
  return (
    <Field label={label} hint={hint}>
      <input type={type} className={inputClass} {...props} />
    </Field>
  );
}

function SelectField({ label, children, ...props }) {
  return (
    <Field label={label}>
      <select className={inputClass} {...props}>
        {children}
      </select>
    </Field>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="mb-4 border-b border-slate-200 pb-2 text-sm font-bold uppercase tracking-wide text-slate-700">
        {title}
      </h3>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {children}
      </div>
    </section>
  );
}

function ModeBadge({ mode }) {
  const isAir = mode === "AIR";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
        isAir
          ? "bg-sky-100 text-sky-700"
          : "bg-amber-100 text-amber-700"
      }`}
    >
      {isAir ? <Plane size={13} /> : <Truck size={13} />}
      {mode}
    </span>
  );
}

function StatusBadge({ active }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        active
          ? "bg-emerald-100 text-emerald-700"
          : "bg-red-100 text-red-700"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function WalkInTariffMaster() {
  const [tariffs, setTariffs] = useState([]);
  const [couriers, setCouriers] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  const [search, setSearch] = useState("");
  const [courierFilter, setCourierFilter] = useState("");
  const [shipmentFilter, setShipmentFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [editingTariff, setEditingTariff] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  // ===================================================
  // FETCH DATA
  // ===================================================

  const loadCouriers = useCallback(async () => {
    try {
      const response = await api.get("/couriers");

      const result = response.data;
      const list = Array.isArray(result)
        ? result
        : result?.couriers || result?.data || [];

      setCouriers(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Load couriers:", err);
      setError(errorMessage(err, "Unable to load couriers."));
    }
  }, []);

  const loadTariffs = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch all tariff records so overlap validation can
      // inspect records outside the currently selected filters.
      const response = await api.get("/walk-in-tariffs", {
        params: { status: "ALL" },
      });

      const result = response.data;
      const list = Array.isArray(result)
        ? result
        : result?.tariffs || result?.data || [];

      if (!Array.isArray(list)) {
        throw new Error("Invalid tariff API response.");
      }

      setTariffs(list);
      setError("");
    } catch (err) {
      console.error("Load tariffs:", err);
      setError(errorMessage(err, "Unable to load tariffs."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCouriers();
    loadTariffs();
  }, [loadCouriers, loadTariffs]);

  // ===================================================
  // FILTERING
  // ===================================================

  const filteredTariffs = useMemo(() => {
    const term = search.trim().toLowerCase();

    return tariffs.filter((tariff) => {
      const courierId = getCourierId(tariff);
      const courierName =
        tariff.courier?.courierName ||
        couriers.find((c) => c._id === courierId)?.courierName ||
        "";

      const matchesSearch =
        !term ||
        [
          tariff.tariffName,
          tariff.destination,
          courierName,
          tariff.shipmentType,
          tariff.mode,
        ].some((value) =>
          String(value || "").toLowerCase().includes(term)
        );

      return (
        matchesSearch &&
        (!courierFilter || courierId === courierFilter) &&
        (!shipmentFilter ||
          tariff.shipmentType === shipmentFilter) &&
        (!modeFilter || tariff.mode === modeFilter) &&
        (statusFilter === "ALL" ||
          (statusFilter === "ACTIVE" && tariff.isActive) ||
          (statusFilter === "INACTIVE" && !tariff.isActive))
      );
    });
  }, [
    tariffs,
    couriers,
    search,
    courierFilter,
    shipmentFilter,
    modeFilter,
    statusFilter,
  ]);

  const summary = useMemo(
    () => ({
      total: filteredTariffs.length,
      active: filteredTariffs.filter((t) => t.isActive).length,
      inactive: filteredTariffs.filter((t) => !t.isActive).length,
      air: filteredTariffs.filter((t) => t.mode === "AIR").length,
      surface: filteredTariffs.filter(
        (t) => t.mode === "SURFACE"
      ).length,
    }),
    [filteredTariffs]
  );

  // ===================================================
  // FORM ACTIONS
  // ===================================================

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFormError("");
  };

  const openAddForm = () => {
    setEditingTariff(null);
    setForm(emptyForm());
    setFormError("");
    setShowForm(true);
  };

  const openEditForm = (tariff) => {
    setEditingTariff(tariff);
    setForm({
      courier: getCourierId(tariff) || "",
      tariffName: tariff.tariffName || "",
      destination: tariff.destination || "",
      shipmentType: tariff.shipmentType || "DOCUMENT",
      mode: tariff.mode || "AIR",
      startingWeight: String(tariff.startingWeight ?? ""),
      endingWeight: String(tariff.endingWeight ?? ""),
      baseRate: String(tariff.baseRate ?? ""),
      minimumCharge: String(tariff.minimumCharge ?? 0),
      fuelSurchargePercent: String(
        tariff.fuelSurchargePercent ?? 0
      ),
      gstPercent: String(tariff.gstPercent ?? 18),
      effectiveFrom: dateInput(tariff.effectiveFrom),
      effectiveTo: dateInput(tariff.effectiveTo),
      remarks: tariff.remarks || "",
    });
    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingTariff(null);
    setForm(emptyForm());
    setFormError("");
  };

  // ===================================================
  // VALIDATION
  // ===================================================

  const validateForm = () => {
    if (!form.courier) return "Please select a courier.";

    if (!form.tariffName.trim())
      return "Tariff name is required.";

    if (!form.destination.trim())
      return "Destination is required.";

    if (
      !SHIPMENT_TYPES.some(
        (item) => item.value === form.shipmentType
      )
    ) {
      return "Invalid shipment type.";
    }

    if (!MODES.some((item) => item.value === form.mode)) {
      return "Invalid shipment mode.";
    }

    const start = Number(form.startingWeight);
    const end = Number(form.endingWeight);

    if (
      form.startingWeight === "" ||
      form.endingWeight === "" ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 1 ||
      end < start
    ) {
      return "Starting and ending weights must be positive whole grams. Ending weight must not be smaller than starting weight.";
    }

    const numericFields = [
      ["baseRate", "Tariff rate"],
      ["minimumCharge", "Minimum charge"],
      ["fuelSurchargePercent", "Fuel surcharge"],
      ["gstPercent", "GST"],
    ];

    for (const [field, label] of numericFields) {
      const value = Number(form[field]);

      if (
        form[field] === "" ||
        !Number.isFinite(value) ||
        value < 0
      ) {
        return `${label} must be a valid non-negative number.`;
      }
    }

    if (!form.effectiveFrom) {
      return "Effective From date is required.";
    }

    if (
      form.effectiveTo &&
      form.effectiveTo < form.effectiveFrom
    ) {
      return "Effective To cannot precede Effective From.";
    }

    // Check overlapping ACTIVE tariffs.
    // Inactive tariffs are rechecked before activation.
    const conflict = tariffs.find((tariff) => {
      if (tariff._id === editingTariff?._id) return false;
      if (!tariff.isActive) return false;

      const sameCombination =
        getCourierId(tariff) === form.courier &&
        normalize(tariff.destination) ===
          normalize(form.destination) &&
        tariff.shipmentType === form.shipmentType &&
        tariff.mode === form.mode;

      if (!sameCombination) return false;

      const existingStart = Number(tariff.startingWeight);
      const existingEnd = Number(tariff.endingWeight);

      if (
        !Number.isFinite(existingStart) ||
        !Number.isFinite(existingEnd)
      ) {
        return false;
      }

      const weightsOverlap =
        existingStart <= end && existingEnd >= start;

      return (
        weightsOverlap &&
        datesOverlap(
          tariff.effectiveFrom,
          tariff.effectiveTo,
          form.effectiveFrom,
          form.effectiveTo
        )
      );
    });

    if (conflict) {
      return `Overlapping tariff exists: ${conflict.tariffName} (${weightLabel(
        conflict.startingWeight
      )}–${weightLabel(conflict.endingWeight)}).`;
    }

    return "";
  };

  // ===================================================
  // SAVE
  // ===================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationError = validateForm();

    if (validationError) {
      setFormError(validationError);
      return;
    }

    const payload = {
      courier: form.courier,
      tariffName: form.tariffName.trim(),
      destination: normalize(form.destination),
      shipmentType: form.shipmentType,
      mode: form.mode,
      startingWeight: Number(form.startingWeight),
      endingWeight: Number(form.endingWeight),
      baseRate: Number(form.baseRate),
      minimumCharge: Number(form.minimumCharge),
      fuelSurchargePercent: Number(
        form.fuelSurchargePercent
      ),
      gstPercent: Number(form.gstPercent),
      effectiveFrom: form.effectiveFrom,
      effectiveTo: form.effectiveTo || null,
      remarks: form.remarks.trim(),
    };

    try {
      setSaving(true);
      setFormError("");
      setMessage("");
      setError("");

      if (editingTariff) {
        await api.put(
          `/walk-in-tariffs/${editingTariff._id}`,
          payload
        );
        setMessage("Tariff updated successfully.");
      } else {
        await api.post("/walk-in-tariffs", payload);
        setMessage("Tariff created successfully.");
      }

      // Close directly: do not call closeForm() while saving=true.
      setShowForm(false);
      setEditingTariff(null);
      setForm(emptyForm());

      await loadTariffs();
    } catch (err) {
      console.error("Save tariff:", err);
      setFormError(errorMessage(err, "Unable to save tariff."));
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // STATUS
  // ===================================================

  const handleStatusChange = async (tariff) => {
    const nextStatus = !tariff.isActive;

    if (nextStatus) {
      const conflict = tariffs.find((other) => {
        if (other._id === tariff._id || !other.isActive)
          return false;

        if (
          getCourierId(other) !== getCourierId(tariff) ||
          normalize(other.destination) !==
            normalize(tariff.destination) ||
          other.shipmentType !== tariff.shipmentType ||
          other.mode !== tariff.mode
        ) {
          return false;
        }

        return (
          Number(other.startingWeight) <=
            Number(tariff.endingWeight) &&
          Number(other.endingWeight) >=
            Number(tariff.startingWeight) &&
          datesOverlap(
            other.effectiveFrom,
            other.effectiveTo,
            tariff.effectiveFrom,
            tariff.effectiveTo
          )
        );
      });

      if (conflict) {
        setError(
          `Cannot activate: overlaps with "${conflict.tariffName}".`
        );
        return;
      }
    }

    const action = nextStatus ? "activate" : "deactivate";

    if (
      !window.confirm(
        `Do you want to ${action} "${tariff.tariffName}"?`
      )
    ) {
      return;
    }

    try {
      setProcessingId(tariff._id);
      setError("");
      setMessage("");

      await api.patch(
        `/walk-in-tariffs/${tariff._id}/status`,
        { isActive: nextStatus }
      );

      setMessage(
        `Tariff ${nextStatus ? "activated" : "deactivated"} successfully.`
      );

      await loadTariffs();
    } catch (err) {
      setError(errorMessage(err, "Unable to change status."));
    } finally {
      setProcessingId(null);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setCourierFilter("");
    setShipmentFilter("");
    setModeFilter("");
    setStatusFilter("ALL");
  };

  // ===================================================
  // RATE PREVIEW
  // ===================================================

  const preview = useMemo(() => {
    const freight = Math.max(
      Number(form.baseRate) || 0,
      Number(form.minimumCharge) || 0
    );

    const fuel =
      (freight * (Number(form.fuelSurchargePercent) || 0)) /
      100;

    const gst =
      ((freight + fuel) * (Number(form.gstPercent) || 0)) /
      100;

    return {
      freight,
      fuel,
      gst,
      total: freight + fuel + gst,
    };
  }, [
    form.baseRate,
    form.minimumCharge,
    form.fuelSurchargePercent,
    form.gstPercent,
  ]);

  // ===================================================
  // UI
  // ===================================================

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* HEADER */}

      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Walk-in Tariff Master
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Courier + Destination + Shipment Type + Mode +
            Weight Range
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              loadCouriers();
              loadTariffs();
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold"
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            type="button"
            onClick={openAddForm}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Plus size={18} />
            Add Tariff
          </button>
        </div>
      </div>

      {/* MESSAGES */}

      {message && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <span>{message}</span>
          <button onClick={() => setMessage("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUMMARY */}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          title="Total"
          value={summary.total}
          icon={Package}
        />
        <StatCard
          title="Active"
          value={summary.active}
          icon={CheckCircle2}
        />
        <StatCard
          title="Inactive"
          value={summary.inactive}
          icon={XCircle}
        />
        <StatCard
          title="Air"
          value={summary.air}
          icon={Plane}
        />
        <StatCard
          title="Surface"
          value={summary.surface}
          icon={Truck}
        />
      </div>

      {/* FILTERS */}

      <div className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-6">
        <div className="relative xl:col-span-2">
          <Search
            size={17}
            className="absolute left-3 top-3 text-slate-400"
          />
          <input
            className={`${inputClass} pl-10`}
            placeholder="Search tariff, courier or destination"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className={inputClass}
          value={courierFilter}
          onChange={(e) => setCourierFilter(e.target.value)}
        >
          <option value="">All Couriers</option>
          {couriers.map((courier) => (
            <option key={courier._id} value={courier._id}>
              {courier.courierName}
            </option>
          ))}
        </select>

        <select
          className={inputClass}
          value={shipmentFilter}
          onChange={(e) => setShipmentFilter(e.target.value)}
        >
          <option value="">All Shipments</option>
          {SHIPMENT_TYPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <select
          className={inputClass}
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
        >
          <option value="">All Modes</option>
          {MODES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            className={inputClass}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            title="Reset filters"
            className="rounded-xl border border-slate-300 px-3"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {/* TABLE */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px]">
            <thead className="bg-slate-100">
              <tr>
                {[
                  "Courier / Tariff",
                  "Destination",
                  "Shipment",
                  "Mode",
                  "Starting Weight",
                  "Ending Weight",
                  "Rate",
                  "Fuel",
                  "GST",
                  "Validity",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-600"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={12}
                    className="py-12 text-center text-slate-500"
                  >
                    Loading tariffs...
                  </td>
                </tr>
              ) : filteredTariffs.length === 0 ? (
                <tr>
                  <td
                    colSpan={12}
                    className="py-12 text-center text-slate-500"
                  >
                    No tariffs found.
                  </td>
                </tr>
              ) : (
                filteredTariffs.map((tariff) => {
                  const courierName =
                    tariff.courier?.courierName ||
                    couriers.find(
                      (c) => c._id === getCourierId(tariff)
                    )?.courierName ||
                    "-";

                  return (
                    <tr
                      key={tariff._id}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-sm">
                        <p className="font-semibold text-slate-900">
                          {courierName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {tariff.tariffName}
                        </p>
                      </td>

                      <td className="px-4 py-3 text-sm font-medium">
                        {tariff.destination}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {String(tariff.shipmentType).replaceAll(
                          "_",
                          " "
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <ModeBadge mode={tariff.mode} />
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {tariff.startingWeight == null
                          ? "Not set"
                          : weightLabel(tariff.startingWeight)}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {tariff.endingWeight == null
                          ? "Not set"
                          : weightLabel(tariff.endingWeight)}
                      </td>

                      <td className="px-4 py-3 text-sm font-bold">
                        ₹{money(tariff.baseRate)}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {tariff.fuelSurchargePercent ?? 0}%
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {tariff.gstPercent ?? 0}%
                      </td>

                      <td className="px-4 py-3 text-xs">
                        <p>{dateLabel(tariff.effectiveFrom)}</p>
                        <p className="text-slate-500">
                          to {dateLabel(tariff.effectiveTo)}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <StatusBadge active={tariff.isActive} />
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditForm(tariff)}
                            title="Edit tariff"
                            className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 size={16} />
                          </button>

                          <button
                            type="button"
                            disabled={processingId === tariff._id}
                            onClick={() =>
                              handleStatusChange(tariff)
                            }
                            title={
                              tariff.isActive
                                ? "Deactivate"
                                : "Activate"
                            }
                            className={`rounded-lg border p-2 disabled:opacity-50 ${
                              tariff.isActive
                                ? "border-red-200 text-red-600"
                                : "border-emerald-200 text-emerald-600"
                            }`}
                          >
                            {tariff.isActive ? (
                              <XCircle size={16} />
                            ) : (
                              <CheckCircle2 size={16} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <div className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {editingTariff
                    ? "Edit Walk-in Tariff"
                    : "Add Walk-in Tariff"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter courier, destination, shipment, mode
                  and weight range.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-6 overflow-y-auto p-5">
                {formError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle
                      size={18}
                      className="mt-0.5 shrink-0"
                    />
                    <span>{formError}</span>
                  </div>
                )}

                <Section title="Tariff Details">
                  <SelectField
                    label="Courier *"
                    name="courier"
                    value={form.courier}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select Courier</option>
                    {couriers
                      .filter(
                        (courier) =>
                          courier.isActive !== false ||
                          courier._id === form.courier
                      )
                      .map((courier) => (
                        <option
                          key={courier._id}
                          value={courier._id}
                        >
                          {courier.courierName}
                        </option>
                      ))}
                  </SelectField>

                  <InputField
                    label="Tariff Name *"
                    name="tariffName"
                    value={form.tariffName}
                    onChange={handleChange}
                    placeholder="DTDC Chennai Air Document"
                    required
                  />

                  <InputField
                    label="Destination *"
                    name="destination"
                    value={form.destination}
                    onChange={handleChange}
                    placeholder="CHENNAI"
                    required
                  />

                  <SelectField
                    label="Shipment Type *"
                    name="shipmentType"
                    value={form.shipmentType}
                    onChange={handleChange}
                  >
                    {SHIPMENT_TYPES.map((item) => (
                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>
                    ))}
                  </SelectField>

                  <SelectField
                    label="Mode *"
                    name="mode"
                    value={form.mode}
                    onChange={handleChange}
                  >
                    {MODES.map((item) => (
                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>
                    ))}
                  </SelectField>
                </Section>

                <Section title="Weight Range & Rate">
                  <InputField
                    label="Starting Weight (grams) *"
                    name="startingWeight"
                    type="number"
                    min="1"
                    step="1"
                    value={form.startingWeight}
                    onChange={handleChange}
                    hint="Example: 1"
                    required
                  />

                  <InputField
                    label="Ending Weight (grams) *"
                    name="endingWeight"
                    type="number"
                    min="1"
                    step="1"
                    value={form.endingWeight}
                    onChange={handleChange}
                    hint="Example: 500"
                    required
                  />

                  <InputField
                    label="Tariff Rate (₹) *"
                    name="baseRate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.baseRate}
                    onChange={handleChange}
                    required
                  />

                  <InputField
                    label="Minimum Charge (₹)"
                    name="minimumCharge"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.minimumCharge}
                    onChange={handleChange}
                    required
                  />
                </Section>

                <Section title="Surcharge & Tax">
                  <InputField
                    label="Fuel Surcharge (%)"
                    name="fuelSurchargePercent"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.fuelSurchargePercent}
                    onChange={handleChange}
                    required
                  />

                  <InputField
                    label="GST (%)"
                    name="gstPercent"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.gstPercent}
                    onChange={handleChange}
                    required
                  />
                </Section>

                <Section title="Validity">
                  <InputField
                    label="Effective From *"
                    name="effectiveFrom"
                    type="date"
                    value={form.effectiveFrom}
                    onChange={handleChange}
                    required
                  />

                  <InputField
                    label="Effective To"
                    name="effectiveTo"
                    type="date"
                    value={form.effectiveTo}
                    onChange={handleChange}
                  />
                </Section>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-4 flex items-center gap-2">
                    <Calculator size={18} />
                    <h3 className="font-bold text-slate-800">
                      Tariff Preview
                    </h3>
                  </div>

                  <p className="mb-4 text-sm text-slate-600">
                    Weight:{" "}
                    <strong>
                      {form.startingWeight || "-"} to{" "}
                      {form.endingWeight || "-"} grams
                    </strong>
                  </p>

                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {[
                      ["Freight", preview.freight],
                      ["Fuel", preview.fuel],
                      ["GST", preview.gst],
                      ["Total", preview.total],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-xl bg-white p-3"
                      >
                        <p className="text-xs text-slate-500">
                          {label}
                        </p>
                        <p className="mt-1 flex items-center font-bold text-slate-900">
                          <IndianRupee size={14} />
                          {money(value)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <Field label="Remarks">
                  <textarea
                    name="remarks"
                    rows={3}
                    value={form.remarks}
                    onChange={handleChange}
                    placeholder="Optional remarks"
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 bg-white px-5 py-4">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingTariff
                      ? "Update Tariff"
                      : "Save Tariff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
 