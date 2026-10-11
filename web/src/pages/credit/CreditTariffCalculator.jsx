
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calculator,
  RefreshCw,
  AlertCircle,
  Loader2,
  IndianRupee,
  Package,
  CheckCircle2,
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

const initialForm = {
  client: "",
  courier: "",
  destination: "",
  shipmentType: "DOCUMENT",
  mode: "AIR",
  shipmentWeight: "",
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const getCourierName = (courier) =>
  courier.courierName ||
  courier.name ||
  courier.companyName ||
  "Unnamed Courier";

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
    throw new Error(result.message || "API request failed.");
  }

  return result;
}

export default function CreditTariffCalculator() {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);

  const [clients, setClients] = useState([]);
  const [couriers, setCouriers] = useState([]);

  const [loadingMasters, setLoadingMasters] = useState(true);
  const [calculating, setCalculating] = useState(false);

  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setResult(null);
    setError("");
  };

  const loadMasters = async (signal) => {
    try {
      setLoadingMasters(true);
      setError("");

      const [clientResponse, courierResponse] =
        await Promise.all([
          apiRequest("/api/credit-clients", { signal }),
          apiRequest("/api/couriers", { signal }),
        ]);

      if (signal?.aborted) return;

      const clientList = Array.isArray(clientResponse.clients)
        ? clientResponse.clients
        : [];

      const courierList =
        courierResponse.couriers ||
        courierResponse.data ||
        [];

      setClients(
        clientList.filter(
          (client) => client.status === "ACTIVE"
        )
      );

      setCouriers(
        Array.isArray(courierList) ? courierList : []
      );
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingMasters(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    loadMasters(controller.signal);

    return () => controller.abort();
  }, []);

  const calculateTariff = async (event) => {
    event.preventDefault();

    setError("");
    setResult(null);

    if (!form.client || !form.courier) {
      setError("Please select a credit client and courier.");
      return;
    }

    if (!form.destination.trim()) {
      setError("Please enter the destination.");
      return;
    }

    const weight = Number(form.shipmentWeight);

    if (!Number.isFinite(weight) || weight <= 0) {
      setError("Shipment weight must be greater than zero.");
      return;
    }

    try {
      setCalculating(true);

      const response = await apiRequest(
        "/api/credit-tariff-calculator/calculate",
        {
          method: "POST",
          body: JSON.stringify({
            client: form.client,
            courier: form.courier,
            destination: form.destination.trim().toUpperCase(),
            shipmentType: form.shipmentType,
            mode: form.mode,
            shipmentWeight: weight,
          }),
        }
      );

      setResult(response);
    } catch (err) {
      setError(err.message);
    } finally {
      setCalculating(false);
    }
  };

  const resetForm = () => {
    setForm({ ...initialForm });
    setResult(null);
    setError("");
  };

  const charges = result?.charges;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-8">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <Calculator size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold md:text-2xl">
              Credit Client Tariff Calculator
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Calculate customer-specific courier charges
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={19} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-5">
        {/* CALCULATOR FORM */}
        <div className="rounded-xl border bg-white shadow-sm lg:col-span-3">
          <div className="border-b px-5 py-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Package size={20} className="text-blue-600" />
              Shipment Details
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Enter the shipment information to calculate the rate.
            </p>
          </div>

          <form onSubmit={calculateTariff} className="space-y-5 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              {/* CREDIT CLIENT */}
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Credit Client *
                </span>

                <select
                  name="client"
                  value={form.client}
                  onChange={updateField}
                  required
                  disabled={loadingMasters || calculating}
                  className={inputClass}
                >
                  <option value="">Select Credit Client</option>

                  {clients.map((client) => (
                    <option
                      key={client._id}
                      value={client._id}
                    >
                      {client.clientCode} - {client.companyName}
                    </option>
                  ))}
                </select>
              </label>

              {/* COURIER */}
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Courier *
                </span>

                <select
                  name="courier"
                  value={form.courier}
                  onChange={updateField}
                  required
                  disabled={loadingMasters || calculating}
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

              {/* DESTINATION */}
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Destination *
                </span>

                <input
                  type="text"
                  name="destination"
                  value={form.destination}
                  onChange={updateField}
                  placeholder="e.g. CHENNAI"
                  required
                  disabled={calculating}
                  className={`${inputClass} uppercase`}
                />
              </label>

              {/* SHIPMENT TYPE */}
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Shipment Type *
                </span>

                <select
                  name="shipmentType"
                  value={form.shipmentType}
                  onChange={updateField}
                  disabled={calculating}
                  className={inputClass}
                >
                  <option value="DOCUMENT">Document</option>
                  <option value="NON_DOCUMENT">Non-Document</option>
                  <option value="PARCEL">Parcel</option>
                </select>
              </label>

              {/* MODE */}
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Transport Mode *
                </span>

                <select
                  name="mode"
                  value={form.mode}
                  onChange={updateField}
                  disabled={calculating}
                  className={inputClass}
                >
                  <option value="AIR">Air</option>
                  <option value="SURFACE">Surface</option>
                </select>
              </label>

              {/* WEIGHT */}
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Shipment Weight (grams) *
                </span>

                <input
                  type="number"
                  name="shipmentWeight"
                  value={form.shipmentWeight}
                  onChange={updateField}
                  placeholder="e.g. 1200"
                  min="1"
                  step="1"
                  required
                  disabled={calculating}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
              Charges are calculated using the active tariff
              configured for the selected client and courier.
              Weight is entered in grams.
            </div>

            <div className="flex flex-wrap gap-3 border-t pt-5">
              <button
                type="submit"
                disabled={loadingMasters || calculating}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {calculating ? (
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <Calculator size={18} />
                )}

                {calculating
                  ? "Calculating..."
                  : "Calculate Charges"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                disabled={calculating}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw size={17} />
                Reset
              </button>
            </div>
          </form>
        </div>

        {/* CALCULATION RESULT */}
        <div className="rounded-xl border bg-white shadow-sm lg:col-span-2">
          <div className="border-b px-5 py-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <IndianRupee size={20} className="text-green-600" />
              Charge Breakdown
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Calculated shipment charges
            </p>
          </div>

          {!charges ? (
            <div className="flex min-h-[350px] flex-col items-center justify-center p-6 text-center">
              <div className="mb-4 rounded-full bg-slate-100 p-5">
                <Calculator
                  size={36}
                  className="text-slate-400"
                />
              </div>

              <h3 className="font-semibold text-slate-700">
                No Calculation Yet
              </h3>

              <p className="mt-2 max-w-xs text-sm text-slate-500">
                Select a credit client, courier and shipment
                details, then click Calculate Charges.
              </p>
            </div>
          ) : (
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm font-medium text-green-700">
                <CheckCircle2 size={18} />
                Tariff calculated successfully
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Total Booking Charge
                </p>

                <p className="mt-2 text-3xl font-bold text-blue-700">
                  {money(charges.totalAmount)}
                </p>
              </div>

              <div className="space-y-3 text-sm">
                {[
                  ["Shipment Weight", `${charges.shipmentWeight} g`],
                  ["Base Rate", money(charges.baseRate)],
                  [
                    `Additional Weight (${charges.additionalUnits} units)`,
                    money(charges.additionalAmount),
                  ],
                  ["Freight", money(charges.freight)],
                  [
                    `Fuel Surcharge (${charges.fuelSurchargePercent}%)`,
                    money(charges.fuelSurcharge),
                  ],
                  [
                    "Taxable Amount",
                    money(charges.taxableAmount),
                  ],
                  [
                    `GST (${charges.gstPercent}%)`,
                    money(charges.gstAmount),
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 border-b pb-3"
                  >
                    <span className="text-slate-500">
                      {label}
                    </span>

                    <span className="font-semibold text-slate-800">
                      {value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-lg bg-blue-600 p-4 text-white">
                <span className="font-semibold">
                  Grand Total
                </span>

                <span className="text-xl font-bold">
                  {money(charges.totalAmount)}
                </span>
              </div>

              <div className="rounded-lg border p-3 text-xs text-slate-500">
                <p>
                  <strong>Destination:</strong>{" "}
                  {result.tariff?.destination}
                </p>

                <p className="mt-1">
                  <strong>Weight Slab:</strong>{" "}
                  {result.tariff?.minWeight} -{" "}
                  {result.tariff?.maxWeight} g
                </p>

                <p className="mt-1">
                  <strong>Mode:</strong>{" "}
                  {result.tariff?.mode}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
