
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  X,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Power,
} from "lucide-react";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const emptyForm = {
  clientCode: "",
  companyName: "",
  contactPerson: "",
  mobile: "",
  email: "",
  gstin: "",
  pan: "",
  billingAddress: "",
  city: "",
  state: "Tamil Nadu",
  pincode: "",
  creditLimit: "0",
  creditDays: "30",
  status: "ACTIVE",
  remarks: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 " +
  "text-sm text-slate-800 outline-none focus:border-blue-500 " +
  "focus:ring-2 focus:ring-blue-100";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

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
  maxLength,
  min,
  placeholder = "",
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
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        maxLength={maxLength}
        min={min}
        placeholder={placeholder}
        disabled={disabled}
        className={`${inputClass} disabled:bg-slate-100`}
      />
    </label>
  );
}

function ClientModal({
  editingClient,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(editingClient);

  const [form, setForm] = useState(
    editingClient
      ? {
          ...emptyForm,
          ...editingClient,
          creditLimit: String(editingClient.creditLimit ?? 0),
          creditDays: String(editingClient.creditDays ?? 30),
        }
      : { ...emptyForm }
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateField = (event) => {
    const { name } = event.target;
    let { value } = event.target;

    if (["mobile", "pincode"].includes(name)) {
      value = value.replace(/\D/g, "").slice(
        0,
        name === "mobile" ? 10 : 6
      );
    }

    if (["clientCode", "gstin", "pan"].includes(name)) {
      value = value.toUpperCase();
    }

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

  const saveClient = async (event) => {
    event.preventDefault();
    if (saving) return;

    setError("");

    if (!/^\d{10}$/.test(form.mobile)) {
      setError("Mobile number must contain exactly 10 digits.");
      return;
    }

    if (!/^\d{6}$/.test(form.pincode)) {
      setError("Pincode must contain exactly 6 digits.");
      return;
    }

    const creditLimit = Number(form.creditLimit);
    const creditDays = Number(form.creditDays);

    if (!Number.isFinite(creditLimit) || creditLimit < 0) {
      setError("Enter a valid credit limit.");
      return;
    }

    if (!Number.isInteger(creditDays) || creditDays < 0) {
      setError("Credit days must be a non-negative whole number.");
      return;
    }

    const payload = {
      clientCode: form.clientCode.trim(),
      companyName: form.companyName.trim(),
      contactPerson: form.contactPerson.trim(),
      mobile: form.mobile,
      email: form.email.trim(),
      gstin: form.gstin.trim(),
      pan: form.pan.trim(),
      billingAddress: form.billingAddress.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode,
      creditLimit,
      creditDays,
      status: form.status,
      remarks: form.remarks.trim(),
    };

    try {
      setSaving(true);

      await apiRequest(
        isEdit
          ? `/api/credit-clients/${editingClient._id}`
          : "/api/credit-clients",
        {
          method: isEdit ? "PUT" : "POST",
          body: JSON.stringify(payload),
        }
      );

      onSaved(
        isEdit
          ? "Credit client updated successfully."
          : "Credit client created successfully."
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
        aria-label={isEdit ? "Edit Credit Client" : "Add Credit Client"}
        className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {isEdit ? "Edit Credit Client" : "Add Credit Client"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Client details and monthly billing terms
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-2 hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={21} />
          </button>
        </div>

        <form onSubmit={saveClient}>
          <div className="space-y-6 p-5">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} className="shrink-0" />
                {error}
              </div>
            )}

            <div>
              <h3 className="mb-4 border-b pb-2 font-bold text-slate-800">
                Company Information
              </h3>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Client Code"
                  required
                  maxLength={30}
                  {...field("clientCode")}
                  disabled={saving || isEdit}
                />

                <FormField
                  label="Company Name"
                  required
                  {...field("companyName")}
                />

                <FormField
                  label="Contact Person"
                  required
                  {...field("contactPerson")}
                />

                <FormField
                  label="Mobile Number"
                  required
                  maxLength={10}
                  {...field("mobile")}
                />

                <FormField
                  label="Email"
                  type="email"
                  {...field("email")}
                />

                <FormField
                  label="GSTIN"
                  maxLength={15}
                  {...field("gstin")}
                />

                <FormField
                  label="PAN"
                  maxLength={10}
                  {...field("pan")}
                />
              </div>
            </div>

            <div>
              <h3 className="mb-4 border-b pb-2 font-bold text-slate-800">
                Billing Address
              </h3>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <div className="md:col-span-2 lg:col-span-3">
                  <FormField
                    label="Billing Address"
                    required
                    {...field("billingAddress")}
                  />
                </div>

                <FormField
                  label="City"
                  required
                  {...field("city")}
                />

                <FormField
                  label="State"
                  required
                  {...field("state")}
                />

                <FormField
                  label="Pincode"
                  required
                  maxLength={6}
                  {...field("pincode")}
                />
              </div>
            </div>

            <div>
              <h3 className="mb-4 border-b pb-2 font-bold text-slate-800">
                Credit and Account Settings
              </h3>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Credit Limit (₹)"
                  type="number"
                  min="0"
                  {...field("creditLimit")}
                />

                <FormField
                  label="Credit Period (Days)"
                  type="number"
                  min="0"
                  {...field("creditDays")}
                />

                <label>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Account Status
                  </span>

                  <select
                    name="status"
                    value={form.status}
                    onChange={updateField}
                    disabled={saving}
                    className={inputClass}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>

                <div className="md:col-span-2 lg:col-span-3">
                  <FormField
                    label="Remarks"
                    {...field("remarks")}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 flex justify-end gap-3 border-t bg-white p-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Save size={17} />
              )}
              {saving ? "Saving..." : "Save Client"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CreditClientMaster() {
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchClients = async (signal) => {
    try {
      setLoading(true);
      setError("");

      const result = await apiRequest("/api/credit-clients", {
        signal,
      });

      if (!signal?.aborted) {
        setClients(
          Array.isArray(result.clients) ? result.clients : []
        );
      }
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
    fetchClients(controller.signal);
    return () => controller.abort();
  }, []);

  const filteredClients = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return clients.filter((client) => {
      const matchesSearch =
        !keyword ||
        [
          client.clientCode,
          client.companyName,
          client.contactPerson,
          client.mobile,
          client.email,
          client.gstin,
          client.city,
        ].some((value) =>
          String(value || "").toLowerCase().includes(keyword)
        );

      const matchesStatus =
        statusFilter === "ALL" || client.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [clients, search, statusFilter]);

  const summary = useMemo(
    () => ({
      total: clients.length,
      active: clients.filter((c) => c.status === "ACTIVE").length,
      inactive: clients.filter((c) => c.status === "INACTIVE").length,
      totalLimit: clients.reduce(
        (sum, c) => sum + Number(c.creditLimit || 0),
        0
      ),
    }),
    [clients]
  );

  const openAdd = () => {
    setEditingClient(null);
    setShowModal(true);
  };

  const openEdit = (client) => {
    setEditingClient(client);
    setShowModal(true);
  };

  const handleSaved = async (message) => {
    setShowModal(false);
    setEditingClient(null);
    setSuccess(message);
    await fetchClients();
  };

  const toggleStatus = async (client) => {
    const nextStatus =
      client.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    const confirmed = window.confirm(
      `Are you sure you want to ${nextStatus === "ACTIVE" ? "activate" : "deactivate"} ${client.companyName}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(client._id);
      setError("");
      setSuccess("");

      await apiRequest(
        `/api/credit-clients/${client._id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      setSuccess(
        `${client.companyName} ${nextStatus.toLowerCase()} successfully.`
      );

      await fetchClients();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <Building2 size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Credit Client Master
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage credit customers and billing terms
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fetchClients()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={17} />
            Add Client
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft size={16} />
            Dashboard
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Total Clients", summary.total],
          ["Active Clients", summary.active],
          ["Inactive Clients", summary.inactive],
          ["Total Credit Limits", money(summary.totalLimit)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {value}
            </p>
          </div>
        ))}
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

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[240px] flex-1">
          <Search
            size={18}
            className="absolute left-3 top-3 text-slate-400"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search code, company, mobile, GSTIN..."
            className={`${inputClass} pl-10`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className={`${inputClass} max-w-[200px]`}
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] text-left text-sm">
            <thead className="bg-slate-800 text-white">
              <tr>
                {[
                  "S.No",
                  "Client Code",
                  "Company Name",
                  "Contact",
                  "GSTIN",
                  "City",
                  "Credit Limit",
                  "Credit Days",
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
                  <td
                    colSpan={10}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    Loading credit clients...
                  </td>
                </tr>
              ) : filteredClients.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    No credit clients found.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client, index) => (
                  <tr key={client._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">{index + 1}</td>

                    <td className="px-4 py-3 font-semibold text-blue-700">
                      {client.clientCode}
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-semibold">
                        {client.companyName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {client.email}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div>{client.contactPerson}</div>
                      <div className="text-xs text-slate-500">
                        {client.mobile}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {client.gstin || "-"}
                    </td>

                    <td className="px-4 py-3">
                      {client.city}
                    </td>

                    <td className="px-4 py-3 font-semibold">
                      {money(client.creditLimit)}
                    </td>

                    <td className="px-4 py-3">
                      {client.creditDays} Days
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          client.status === "ACTIVE"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {client.status}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(client)}
                          className="rounded-lg bg-blue-50 p-2 text-blue-700 hover:bg-blue-100"
                          title="Edit Client"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleStatus(client)}
                          disabled={updatingId === client._id}
                          className={`rounded-lg p-2 disabled:opacity-50 ${
                            client.status === "ACTIVE"
                              ? "bg-red-50 text-red-700 hover:bg-red-100"
                              : "bg-green-50 text-green-700 hover:bg-green-100"
                          }`}
                          title={
                            client.status === "ACTIVE"
                              ? "Deactivate Client"
                              : "Activate Client"
                          }
                        >
                          {updatingId === client._id ? (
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
          Showing {filteredClients.length} of {clients.length} clients
        </div>
      </div>

      {showModal && (
        <ClientModal
          editingClient={editingClient}
          onClose={() => setShowModal(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
