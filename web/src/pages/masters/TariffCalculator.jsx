
import { useEffect, useState } from "react";
import api from "../../services/api";

const today = () => {
  const now = new Date();
  const local = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  );
  return local.toISOString().slice(0, 10);
};

const money = (value) =>
  Number(value ?? 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

const initialForm = {
  courier: "",
  destination: "",
  shipmentType: "DOCUMENT",
  mode: "AIR",
  shipmentWeight: "",
  bookingDate: today(),
};

export default function TariffCalculator() {
  const [couriers, setCouriers] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadCouriers = async () => {
      try {
        const response = await api.get("/couriers");

        const data = response.data;
        const list = Array.isArray(data)
          ? data
          : data.couriers || data.data || [];

        setCouriers(
          list.filter((item) => item.isActive !== false)
        );
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load courier master."
        );
      }
    };

    loadCouriers();
  }, []);

  const updateField = (name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
    setResult(null);
    setError("");
  };

  const calculateRate = async (event) => {
    event.preventDefault();
    setError("");
    setResult(null);

    if (!form.courier) {
      setError("Please select a courier.");
      return;
    }

    if (!form.destination.trim()) {
      setError("Please enter destination.");
      return;
    }

    const weight = Number(form.shipmentWeight);

    if (!Number.isSafeInteger(weight) || weight <= 0) {
      setError("Weight must be a positive whole number in grams.");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post(
        "/tariff-calculator/calculate",
        {
          ...form,
          destination: form.destination.trim().toUpperCase(),
          shipmentWeight: weight,
        }
      );

      setResult(response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to calculate tariff."
      );
    } finally {
      setLoading(false);
    }
  };

  const charges = result?.charges;
  const tariff = result?.tariff;

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Walk-in Tariff Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Calculate courier charges using your saved tariff master.
          </p>
        </div>

        <form
          onSubmit={calculateRate}
          className="rounded-2xl bg-white p-6 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Courier *
              </label>
              <select
                value={form.courier}
                onChange={(e) =>
                  updateField("courier", e.target.value)
                }
                className="w-full rounded-lg border p-3"
                required
              >
                <option value="">Select Courier</option>
                {couriers.map((courier) => (
                  <option key={courier._id} value={courier._id}>
                    {courier.courierName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Destination *
              </label>
              <input
                value={form.destination}
                onChange={(e) =>
                  updateField("destination", e.target.value)
                }
                placeholder="Example: CHENNAI"
                className="w-full rounded-lg border p-3 uppercase"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Shipment Type *
              </label>
              <select
                value={form.shipmentType}
                onChange={(e) =>
                  updateField("shipmentType", e.target.value)
                }
                className="w-full rounded-lg border p-3"
              >
                <option value="DOCUMENT">DOCUMENT</option>
                <option value="NON_DOCUMENT">NON DOCUMENT</option>
                <option value="PARCEL">PARCEL</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Mode *
              </label>
              <select
                value={form.mode}
                onChange={(e) =>
                  updateField("mode", e.target.value)
                }
                className="w-full rounded-lg border p-3"
              >
                <option value="AIR">AIR</option>
                <option value="SURFACE">SURFACE</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Weight (grams) *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={form.shipmentWeight}
                onChange={(e) =>
                  updateField("shipmentWeight", e.target.value)
                }
                placeholder="Example: 750"
                className="w-full rounded-lg border p-3"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Booking Date *
              </label>
              <input
                type="date"
                value={form.bookingDate}
                onChange={(e) =>
                  updateField("bookingDate", e.target.value)
                }
                className="w-full rounded-lg border p-3"
                required
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {loading ? "Calculating..." : "Calculate Rate"}
            </button>

            <button
              type="button"
              onClick={() => {
                setForm({
                  ...initialForm,
                  bookingDate: today(),
                });
                setResult(null);
                setError("");
              }}
              className="rounded-lg border px-6 py-3 font-semibold"
            >
              Reset
            </button>
          </div>
        </form>

        {result?.success && charges && (
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="bg-slate-900 p-5 text-white">
              <h2 className="text-xl font-bold">
                Tariff Calculation Result
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {tariff?.tariffName || "Matched Tariff"}
              </p>
            </div>

            <div className="space-y-5 p-6">
              <div className="grid gap-4 text-sm md:grid-cols-3">
                <div>
                  <span className="text-slate-500">
                    Destination
                  </span>
                  <p className="font-semibold">
                    {result.shipment?.destination}
                  </p>
                </div>

                <div>
                  <span className="text-slate-500">
                    Shipment Weight
                  </span>
                  <p className="font-semibold">
                    {result.shipment?.shipmentWeight} g
                  </p>
                </div>

                <div>
                  <span className="text-slate-500">
                    Tariff Weight Range
                  </span>
                  <p className="font-semibold">
                    {tariff?.startingWeight}–
                    {tariff?.endingWeight} g
                  </p>
                </div>
              </div>

              <div className="divide-y rounded-xl border">
                {[
                  ["Base Rate", money(charges.baseRate)],
                  [
                    "Minimum Charge",
                    money(charges.minimumCharge),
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
                    className="flex justify-between px-4 py-3 text-sm"
                  >
                    <span className="text-slate-600">
                      {label}
                    </span>
                    <span className="font-semibold">{value}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-xl bg-blue-50 p-5">
                <span className="font-bold text-blue-900">
                  Total Payable
                </span>
                <span className="text-3xl font-extrabold text-blue-800">
                  {money(charges.totalAmount)}
                </span>
              </div>

              <p className="text-xs text-slate-500">
                Calculation only. No booking or payment has
                been created.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
