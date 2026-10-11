
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Power,
  X,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  IndianRupee,
} from "lucide-react";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const emptyForm = {
  client: "",
  courier: "",
  destination: "",
  shipmentType: "DOCUMENT",
  mode: "AIR",
  minWeight: "0",
  maxWeight: "500",
  rate: "",
  additionalWeight: "500",
  additionalRate: "0",
  fuelSurchargePercent: "0",
  gstPercent: "18",
  status: "ACTIVE",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 " +
  "text-sm text-slate-800 outline-none focus:border-blue-500 " +
  "focus:ring-2 focus:ring-blue-100";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const getId = (value) => {
  if (!value) return "";
  return typeof value === "object" ? value._id || "" : value;
};

const getClientName = (client) => {
  if (!client) return "-";
  if (typeof client === "string") return client;

  return `${client.clientCode || ""} - ${
    client.companyName || ""
  }`.trim();
};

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

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Request failed.");
  }

  return result;
}

function FormField({
  label,
  name,
  value,
  onChange,
  required = false,
  type = "text",
  min,
  step,
  placeholder,
  disabled = false,
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>

      <input
        name={name}
        value={value}
        onChange={onChange}
        type={type}
        min={min}
        step={step}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className={`${inputClass} disabled:bg-slate-100`}
      />
    </label>
  );
}

function TariffModal({
  editingTariff,
  clients,
  couriers,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(editingTariff);

  const [form, setForm] = useState(() => {
    if (!editingTariff) return { ...emptyForm };

    return {
      ...emptyForm,
      ...editingTariff,
      client: getId(editingTariff.client),
      courier: getId(editingTariff.courier),
      minWeight: String(editingTariff.minWeight ?? 0),
      maxWeight: String(editingTariff.maxWeight ?? 500),
      rate: String(editingTariff.rate ?? ""),
      additionalWeight: String(
        editingTariff.additionalWeight ?? 500
      ),
      additionalRate: String(
        editingTariff.additionalRate ?? 0
      ),
      fuelSurchargePercent: String(
        editingTariff.fuelSurchargePercent ?? 0
      ),
      gstPercent: String(editingTariff.gstPercent ?? 18),
    };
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

  const field = (name) => ({
    name,
    value: form[name],
    onChange: updateField,
    disabled: saving,
  });

  const saveTariff = async (event) => {
    event.preventDefault();
    if (saving) return;

    setError("");

    const numericFields = [
      "minWeight",
      "maxWeight",
      "rate",
      "additionalWeight",
      "additionalRate",
      "fuelSurchargePercent",
      "gstPercent",
    ];

    const numbers = {};

    for (const name of numericFields) {
      if (String(form[name]).trim() === "") {
        setError(`Enter ${name}.`);
        return;
      }

      const value = Number(form[name]);

      if (!Number.isFinite(value) || value < 0) {
        setError(`${name} must be a non-negative number.`);
        return;
      }

      numbers[name] = value;
    }

    if (numbers.maxWeight < numbers.minWeight) {
      setError(
        "Maximum weight must be greater than or equal to minimum weight."
      );
      return;
    }

    if (!form.client || !form.courier) {
      setError("Select both client and courier.");
      return;
    }

    if (!form.destination.trim()) {
      setError("Destination is required.");
      return;
    }

    const payload = {
      client: form.client,
      courier: form.courier,
      destination: form.destination.trim().toUpperCase(),
      shipmentType: form.shipmentType,
      mode: form.mode,
      ...numbers,
      status: form.status,
    };

    try {
      setSaving(true);

      await apiRequest(
        isEdit
          ? `/api/credit-client-tariffs/${editingTariff._id}`
          : "/api/credit-client-tariffs",
        {
          method: isEdit ? "PUT" : "POST",
          body: JSON.stringify(payload),
        }
      );

      onSaved(
        isEdit
          ? "Client tariff updated successfully."
          : "Client tariff created successfully."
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
        aria-label={isEdit ? "Edit Client Tariff" : "Add Client Tariff"}
        className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-5">
          <div>
            <h2 className="text-xl font-bold">
              {isEdit ? "Edit Client Tariff" : "Add Client Tariff"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Configure customer-specific courier rates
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

        <form onSubmit={saveTariff}>
          <div className="space-y-6 p-5">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} />
                {error}
              </div>
            )}

            <div>
              <h3 className="mb-4 border-b pb-2 font-bold">
                Client and Courier
              </h3>

              <div className="grid gap-4 md:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-sm font-medium">
                    Credit Client *
                  </span>

                  <select
                    {...field("client")}
                    required
                    className={inputClass}
                  >
                    <option value="">Select Credit Client</option>

                    {clients
                      .filter(
                        (client) =>
                          client.status === "ACTIVE" ||
                          getId(client) === form.client
                      )
                      .map((client) => (
                        <option
                          key={client._id}
                          value={client._id}
                        >
                          {client.clientCode} - {client.companyName}
                        </option>
                      ))}
                  </select>
                </label>

                <label>
                  <span className="mb-1.5 block text-sm font-medium">
                    Courier *
                  </span>

                  <select
                    {...field("courier")}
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
            </div>

            <div>
              <h3 className="mb-4 border-b pb-2 font-bold">
                Destination and Shipment
              </h3>

              <div className="grid gap-4 md:grid-cols-3">
                <FormField
                  label="Destination"
                  placeholder="CHENNAI"
                  required
                  {...field("destination")}
                />

                <label>
                  <span className="mb-1.5 block text-sm font-medium">
                    Shipment Type
                  </span>

                  <select
                    {...field("shipmentType")}
                    className={inputClass}
                  >
                    <option value="DOCUMENT">Document</option>
                    <option value="NON_DOCUMENT">
                      Non-Document
                    </option>
                    <option value="PARCEL">Parcel</option>
                  </select>
                </label>

                <label>
                  <span className="mb-1.5 block text-sm font-medium">
                    Mode
                  </span>

                  <select
                    {...field("mode")}
                    className={inputClass}
                  >
                    <option value="AIR">Air</option>
                    <option value="SURFACE">Surface</option>
                  </select>
                </label>
              </div>
            </div>

            <div>
              <h3 className="mb-4 border-b pb-2 font-bold">
                Weight Slab and Rates
              </h3>

              <div className="grid gap-4 md:grid-cols-3">
                <FormField
                  label="Minimum Weight (g)"
                  type="number"
                  min="0"
                  step="1"
                  required
                  {...field("minWeight")}
                />

                <FormField
                  label="Maximum Weight (g)"
                  type="number"
                  min="0"
                  step="1"
                  required
                  {...field("maxWeight")}
                />

                <FormField
                  label="Base Rate (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  {...field("rate")}
                />

                <FormField
                  label="Additional Weight (g)"
                  type="number"
                  min="0"
                  step="1"
                  required
                  {...field("additionalWeight")}
                />

                <FormField
                  label="Additional Rate (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  {...field("additionalRate")}
                />

                <FormField
                  label="Fuel Surcharge (%)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  {...field("fuelSurchargePercent")}
                />

                <FormField
                  label="GST (%)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  {...field("gstPercent")}
                />

                <label>
                  <span className="mb-1.5 block text-sm font-medium">
                    Status
                  </span>

                  <select
                    {...field("status")}
                    className={inputClass}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 flex justify-end gap-3 border-t bg-white p-4">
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
              {saving ? "Saving..." : "Save Tariff"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ClientTariffMaster() {
  const navigate = useNavigate();

  const [tariffs, setTariffs] = useState([]);
  const [clients, setClients] = useState([]);
  const [couriers, setCouriers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showModal, setShowModal] = useState(false);
  const [editingTariff, setEditingTariff] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchData = async (signal) => {
    try {
      setLoading(true);
      setError("");

      const [tariffResult, clientResult, courierResult] =
        await Promise.all([
          apiRequest("/api/credit-client-tariffs", { signal }),
          apiRequest("/api/credit-clients", { signal }),
          apiRequest("/api/couriers", { signal }),
        ]);

      if (signal?.aborted) return;

      setTariffs(
        Array.isArray(tariffResult.tariffs)
          ? tariffResult.tariffs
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
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchData(controller.signal);

    return () => controller.abort();
  }, []);

  const filteredTariffs = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return tariffs.filter((tariff) => {
      const searchable = [
        getClientName(tariff.client),
        getCourierName(tariff.courier),
        tariff.destination,
        tariff.shipmentType,
        tariff.mode,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !keyword || searchable.includes(keyword);

      const matchesClient =
        clientFilter === "ALL" ||
        getId(tariff.client) === clientFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        tariff.status === statusFilter;

      return (
        matchesSearch &&
        matchesClient &&
        matchesStatus
      );
    });
  }, [tariffs, search, clientFilter, statusFilter]);

  const openAdd = () => {
    setEditingTariff(null);
    setShowModal(true);
  };

  const openEdit = (tariff) => {
    setEditingTariff(tariff);
    setShowModal(true);
  };

  const handleSaved = async (message) => {
    setShowModal(false);
    setEditingTariff(null);
    setSuccess(message);
    await fetchData();
  };

  const toggleStatus = async (tariff) => {
    const nextStatus =
      tariff.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    if (
      !window.confirm(
        `Change tariff status to ${nextStatus}?`
      )
    ) {
      return;
    }

    try {
      setUpdatingId(tariff._id);
      setError("");
      setSuccess("");

      await apiRequest(
        `/api/credit-client-tariffs/${tariff._id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      setSuccess("Tariff status updated successfully.");
      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <IndianRupee size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold md:text-2xl">
              Credit Client Tariff Master
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Customer-specific courier pricing
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => fetchData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus size={17} />
            Add Tariff
          </button>

          <button
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft size={16} />
            Dashboard
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total Tariffs", tariffs.length],
          [
            "Active Tariffs",
            tariffs.filter((t) => t.status === "ACTIVE").length,
          ],
          [
            "Inactive Tariffs",
            tariffs.filter((t) => t.status === "INACTIVE").length,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border bg-white p-4">
        <div className="relative min-w-[230px] flex-1">
          <Search
            size={18}
            className="absolute left-3 top-3 text-slate-400"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search courier, client, destination..."
            className={`${inputClass} pl-10`}
          />
        </div>

        <select
          value={clientFilter}
          onChange={(event) => setClientFilter(event.target.value)}
          className={`${inputClass} max-w-[260px]`}
        >
          <option value="ALL">All Credit Clients</option>

          {clients.map((client) => (
            <option key={client._id} value={client._id}>
              {client.clientCode} - {client.companyName}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className={`${inputClass} max-w-[180px]`}
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1450px] text-left text-sm">
            <thead className="bg-slate-800 text-white">
              <tr>
                {[
                  "S.No",
                  "Credit Client",
                  "Courier",
                  "Destination",
                  "Shipment",
                  "Mode",
                  "Weight Slab",
                  "Base Rate",
                  "Extra Weight",
                  "Extra Rate",
                  "Fuel %",
                  "GST %",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={14} className="p-10 text-center">
                    Loading tariffs...
                  </td>
                </tr>
              ) : filteredTariffs.length === 0 ? (
                <tr>
                  <td
                    colSpan={14}
                    className="p-10 text-center text-slate-500"
                  >
                    No tariffs found.
                  </td>
                </tr>
              ) : (
                filteredTariffs.map((tariff, index) => (
                  <tr
                    key={tariff._id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-3">{index + 1}</td>
                    <td className="px-4 py-3 font-semibold">
                      {getClientName(tariff.client)}
                    </td>
                    <td className="px-4 py-3">
                      {getCourierName(tariff.courier)}
                    </td>
                    <td className="px-4 py-3">
                      {tariff.destination}
                    </td>
                    <td className="px-4 py-3">
                      {tariff.shipmentType}
                    </td>
                    <td className="px-4 py-3">
                      {tariff.mode}
                    </td>
                    <td className="px-4 py-3">
                      {tariff.minWeight} - {tariff.maxWeight} g
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {money(tariff.rate)}
                    </td>
                    <td className="px-4 py-3">
                      {tariff.additionalWeight} g
                    </td>
                    <td className="px-4 py-3">
                      {money(tariff.additionalRate)}
                    </td>
                    <td className="px-4 py-3">
                      {tariff.fuelSurchargePercent}%
                    </td>
                    <td className="px-4 py-3">
                      {tariff.gstPercent}%
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          tariff.status === "ACTIVE"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {tariff.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openEdit(tariff)}
                          title="Edit Tariff"
                          className="rounded-lg bg-blue-50 p-2 text-blue-700"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => toggleStatus(tariff)}
                          disabled={updatingId === tariff._id}
                          title="Change Status"
                          className="rounded-lg bg-slate-100 p-2 text-slate-700 disabled:opacity-50"
                        >
                          {updatingId === tariff._id ? (
                            <Loader2
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <Power size={16} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t p-4 text-sm text-slate-500">
          Showing {filteredTariffs.length} of {tariffs.length} tariffs
        </div>
      </div>

      {showModal && (
        <TariffModal
          editingTariff={editingTariff}
          clients={clients}
          couriers={couriers}
          onClose={() => setShowModal(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
