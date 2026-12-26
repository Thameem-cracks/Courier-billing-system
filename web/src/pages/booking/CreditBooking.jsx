
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, Search, Plus, Save, Calculator,
  Printer, CheckCircle2, Loader2, RefreshCw,
} from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const input =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 " +
  "text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const emptyAddress = () => ({
  address: "", city: "", state: "", pincode: "", landmark: "",
});

const initialForm = () => ({
  client: "",
  courier: "",
  awbMode: "AUTO",
  clientAWB: "",
  awbNumber: "",
  whatsappConsent: false,
  receiverId: "",
  receiverAddressId: "",
  destination: "",
  shipmentType: "DOCUMENT",
  mode: "AIR",
  weightGrams: "",
  pieces: "1",
  contents: "",
  declaredValue: "0",
  remarks: "",
});

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

async function api(path, options = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    const error = new Error(result.message || "Request failed.");
    error.status = response.status;
    throw error;
  }

  return result;
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </span>
      {children}
    </label>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-xl border bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-bold text-slate-800">{title}</h2>
      {children}
    </section>
  );
}

export default function CreditBooking() {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [clients, setClients] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [awbs, setAwbs] = useState([]);

  const [receiverMobile, setReceiverMobile] = useState("");
  const [receiver, setReceiver] = useState(null);
  const [receiverName, setReceiverName] = useState("");
  const [receiverEmail, setReceiverEmail] = useState("");
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [showAddressForm, setShowAddressForm] = useState(false);

  const [calculation, setCalculation] = useState(null);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingAWBs, setLoadingAWBs] = useState(false);
  const [searching, setSearching] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedClient = clients.find((c) => c._id === form.client);
  const selectedAddress = receiver?.addresses?.find(
    (a) => a._id === form.receiverAddressId
  );

  function update(key, value) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
      ...(["client", "courier"].includes(key)
        ? { clientAWB: "", awbNumber: "" }
        : {}),
    }));

    if (
      ["client", "courier", "destination", "shipmentType",
        "mode", "weightGrams"].includes(key)
    ) {
      setCalculation(null);
    }

    setError("");
  }

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [clientResult, courierResult] = await Promise.all([
          api("/api/credit-clients"),
          api("/api/couriers"),
        ]);

        if (!active) return;

        setClients(
          (clientResult.clients || []).filter(
            (c) => c.status === "ACTIVE"
          )
        );

        const list = courierResult.couriers || courierResult.data || [];
        setCouriers(Array.isArray(list) ? list : []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!form.client || !form.courier) {
      setAwbs([]);
      return;
    }

    const controller = new AbortController();

    async function loadAWBs() {
      setLoadingAWBs(true);

      try {
        const query = new URLSearchParams({
          client: form.client,
          courier: form.courier,
        });

        const result = await api(
          `/api/client-awbs/available?${query}`,
          { signal: controller.signal }
        );

        if (!controller.signal.aborted) {
          setAwbs(result.awbs || []);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setAwbs([]);
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) setLoadingAWBs(false);
      }
    }

    loadAWBs();
    return () => controller.abort();
  }, [form.client, form.courier]);

  function changeReceiverMobile(value) {
    setReceiverMobile(value.replace(/\D/g, "").slice(0, 10));
    setReceiver(null);
    setReceiverName("");
    setReceiverEmail("");
    setAddressForm(emptyAddress());
    setShowAddressForm(false);
    setForm((previous) => ({
      ...previous,
      receiverId: "",
      receiverAddressId: "",
    }));
    setError("");
    setNotice("");
  }

  async function searchReceiver() {
    if (!/^\d{10}$/.test(receiverMobile)) {
      setError("Enter a valid 10-digit receiver mobile number.");
      return;
    }

    setSearching(true);
    setError("");
    setNotice("");

    try {
      const result = await api(
        `/api/receivers/mobile/${receiverMobile}`
      );

      const found = result.receiver;
      const addresses = found.addresses || [];
      const preferred =
        addresses.find((a) => a.isDefault) || addresses[0];

      setReceiver(found);
      setReceiverName(found.receiverName || "");
      setReceiverEmail(found.email || "");
      setShowAddressForm(false);
      setForm((previous) => ({
        ...previous,
        receiverId: found._id,
        receiverAddressId: preferred?._id || "",
      }));
      setNotice("Receiver found successfully.");
    } catch (err) {
      if (err.status === 404) {
        setReceiver(null);
        setShowAddressForm(true);
        setNotice("Receiver not found. Register a new receiver.");
      } else {
        setError(err.message);
      }
    } finally {
      setSearching(false);
    }
  }

  async function saveReceiver() {
    setError("");

    if (!receiver && !receiverName.trim()) {
      setError("Receiver name is required.");
      return;
    }

    if (
      !addressForm.address.trim() ||
      !addressForm.city.trim() ||
      !/^\d{6}$/.test(addressForm.pincode)
    ) {
      setError("Enter address, city and valid 6-digit pincode.");
      return;
    }

    setRegistering(true);

    try {
      const result = receiver
        ? await api(
            `/api/receivers/mobile/${receiverMobile}/address`,
            {
              method: "POST",
              body: JSON.stringify(addressForm),
            }
          )
        : await api("/api/receivers", {
            method: "POST",
            body: JSON.stringify({
              receiverName: receiverName.trim(),
              mobile: receiverMobile,
              email: receiverEmail.trim(),
              address: addressForm,
            }),
          });

      const saved = result.receiver;
      const addresses = saved.addresses || [];
      const lastAddress = addresses[addresses.length - 1];

      setReceiver(saved);
      setReceiverName(saved.receiverName);
      setReceiverEmail(saved.email || "");
      setForm((previous) => ({
        ...previous,
        receiverId: saved._id,
        receiverAddressId: lastAddress?._id || "",
      }));
      setAddressForm(emptyAddress());
      setShowAddressForm(false);
      setNotice(result.message || "Receiver saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setRegistering(false);
    }
  }

  async function calculateTariff() {
    setError("");
    setCalculation(null);

    if (
      !form.client ||
      !form.courier ||
      !form.destination.trim() ||
      !(Number(form.weightGrams) > 0)
    ) {
      setError("Select client, courier, destination and valid weight.");
      return;
    }

    setCalculating(true);

    try {
      const result = await api(
        "/api/credit-tariff-calculator/calculate",
        {
          method: "POST",
          body: JSON.stringify({
            client: form.client,
            courier: form.courier,
            destination: form.destination.trim().toUpperCase(),
            shipmentType: form.shipmentType,
            mode: form.mode,
            shipmentWeight: Number(form.weightGrams),
          }),
        }
      );

      setCalculation(result);
      setNotice("Tariff calculated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setCalculating(false);
    }
  }

  async function submitBooking(event) {
    event.preventDefault();
    setError("");

    if (!form.receiverId || !form.receiverAddressId) {
      setError("Search and select a receiver address.");
      return;
    }

    if (form.awbMode === "MANUAL" && !form.clientAWB && !form.awbNumber.trim()) {
      setError("Select or enter an available registered AWB.");
      return;
    }

    if (!calculation) {
      setError("Calculate the tariff before booking.");
      return;
    }

    if (!Number.isInteger(Number(form.pieces)) ||
        Number(form.pieces) < 1) {
      setError("Pieces must be a positive whole number.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        client: form.client,
        courier: form.courier,
        awbMode: form.awbMode,
        ...(form.awbMode === "MANUAL"
          ? { clientAWB: form.clientAWB, awbNumber: form.awbNumber }
          : {}),
        receiverId: form.receiverId,
        receiverAddressId: form.receiverAddressId,
        destination: form.destination.trim().toUpperCase(),
        shipmentType: form.shipmentType,
        mode: form.mode,
        weightGrams: Number(form.weightGrams),
        pieces: Number(form.pieces),
        contents: form.contents.trim(),
        declaredValue: Number(form.declaredValue),
        remarks: form.remarks.trim(),
        whatsappConsent: form.whatsappConsent,
      };

      const result = await api("/api/credit-bookings", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setBooking(result.booking);
      setNotice("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setForm(initialForm());
    setReceiverMobile("");
    setReceiver(null);
    setReceiverName("");
    setReceiverEmail("");
    setAddressForm(emptyAddress());
    setShowAddressForm(false);
    setCalculation(null);
    setBooking(null);
    setError("");
    setNotice("");
  }

  if (booking) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border bg-white p-8 text-center shadow-sm">
        <CheckCircle2
          size={60}
          className="mx-auto text-green-600"
        />
        <h1 className="mt-4 text-2xl font-bold text-slate-800">
          Credit Booking Successful
        </h1>

        <div className="mt-6 space-y-3 rounded-lg bg-slate-50 p-5 text-left">
          <p><strong>Booking Number:</strong> {booking.bookingNumber}</p>
          <p><strong>AWB Number:</strong> {booking.awbNumber}</p>
          <p><strong>Receiver:</strong> {booking.receiver?.name}</p>
          <p><strong>Destination:</strong> {booking.destination}</p>
          <p>
            <strong>Total Credit Amount:</strong>{" "}
            {money(booking.charges?.totalAmount)}
          </p>
          <p><strong>Payment Mode:</strong> CREDIT</p>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(`/booking/credit-print/${booking._id}`)
            }
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-white"
          >
            <Printer size={17} /> Print AWB / Receipt
          </button>

          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg bg-blue-600 px-5 py-3 text-white"
          >
            New Booking
          </button>

          <button
            type="button"
            onClick={() => navigate("/booking/credit-register")}
            className="rounded-lg bg-slate-800 px-5 py-3 text-white"
          >
            Booking Register
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={submitBooking}
      className="mx-auto max-w-7xl space-y-5 pb-8"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">Credit Booking</h1>
          <p className="text-sm text-slate-500">
            Credit client sender, receiver lookup and AWB allocation
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate("/booking/credit-register")}
            className="rounded-lg border px-4 py-2 text-sm"
          >
            Booking Register
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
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

      {notice && (
        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
          {notice}
        </div>
      )}

      <Section title="1. Credit Client & Courier">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Credit Client *">
            <select
              className={input}
              required
              disabled={loading}
              value={form.client}
              onChange={(e) => update("client", e.target.value)}
            >
              <option value="">Select Credit Client</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.clientCode} - {c.companyName}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Courier *">
            <select
              className={input}
              required
              disabled={loading}
              value={form.courier}
              onChange={(e) => update("courier", e.target.value)}
            >
              <option value="">Select Courier</option>
              {couriers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.courierName || c.name || c.companyName}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Section>

      <Section title="2. Sender Details — Credit Client">
        {selectedClient ? (
          <div className="grid gap-4 rounded-lg bg-blue-50 p-4 text-sm md:grid-cols-2">
            <p><strong>Company:</strong> {selectedClient.companyName}</p>
            <p><strong>Contact:</strong> {selectedClient.contactPerson || "-"}</p>
            <p><strong>Mobile:</strong> {selectedClient.mobile || "-"}</p>
            <p><strong>Address:</strong> {selectedClient.billingAddress || "-"}</p>
            <p><strong>City:</strong> {selectedClient.city || "-"}</p>
            <p><strong>State:</strong> {selectedClient.state || "-"}</p>
            <p><strong>Pincode:</strong> {selectedClient.pincode || "-"}</p>
            <p><strong>GSTIN:</strong> {selectedClient.gstin || "-"}</p>
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            Select a Credit Client to populate sender details automatically.
          </p>
        )}
      </Section>

      <Section title="3. Receiver Details">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <Field label="Receiver Mobile Number *">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                className={input}
                placeholder="Enter 10-digit mobile number"
                value={receiverMobile}
                onChange={(e) => changeReceiverMobile(e.target.value)}
              />
            </Field>
          </div>

          <button
            type="button"
            onClick={searchReceiver}
            disabled={searching || receiverMobile.length !== 10}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-white disabled:opacity-50"
          >
            {searching
              ? <Loader2 size={17} className="animate-spin" />
              : <Search size={17} />}
            Search Receiver
          </button>
        </div>

        {receiver && (
          <div className="mt-5 space-y-4">
            <div className="rounded-lg bg-green-50 p-4 text-sm">
              <p><strong>Name:</strong> {receiver.receiverName}</p>
              <p><strong>Mobile:</strong> {receiver.mobile}</p>
              <p><strong>Email:</strong> {receiver.email || "-"}</p>
            </div>

            <Field label="Select Receiver Address *">
              <select
                className={input}
                required
                value={form.receiverAddressId}
                onChange={(e) =>
                  update("receiverAddressId", e.target.value)
                }
              >
                <option value="">Select Address</option>
                {(receiver.addresses || []).map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.address}, {a.city} - {a.pincode}
                  </option>
                ))}
              </select>
            </Field>

            {selectedAddress && (
              <div className="rounded-lg bg-slate-50 p-4 text-sm">
                <p className="font-semibold">{selectedAddress.address}</p>
                <p>
                  {selectedAddress.city}, {selectedAddress.state} -{" "}
                  {selectedAddress.pincode}
                </p>
                {selectedAddress.landmark && (
                  <p>Landmark: {selectedAddress.landmark}</p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowAddressForm((v) => !v)}
              className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm"
            >
              <Plus size={16} /> Add Another Address
            </button>
          </div>
        )}

        {showAddressForm && (
          <div className="mt-5 space-y-4 rounded-lg border bg-slate-50 p-4">
            <h3 className="font-semibold">
              {receiver ? "Add Receiver Address" : "Register New Receiver"}
            </h3>

            {!receiver && (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Receiver Name *">
                  <input
                    className={input}
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                  />
                </Field>
                <Field label="Email">
                  <input
                    type="email"
                    className={input}
                    value={receiverEmail}
                    onChange={(e) => setReceiverEmail(e.target.value)}
                  />
                </Field>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {[
                ["address", "Address *"],
                ["city", "City *"],
                ["state", "State"],
                ["pincode", "Pincode *"],
                ["landmark", "Landmark"],
              ].map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    className={input}
                    maxLength={key === "pincode" ? 6 : undefined}
                    value={addressForm[key]}
                    onChange={(e) =>
                      setAddressForm((previous) => ({
                        ...previous,
                        [key]: key === "pincode"
                          ? e.target.value.replace(/\D/g, "")
                          : e.target.value,
                      }))
                    }
                  />
                </Field>
              ))}
            </div>

            <button
              type="button"
              onClick={saveReceiver}
              disabled={registering}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-white disabled:opacity-50"
            >
              {registering
                ? <Loader2 size={17} className="animate-spin" />
                : <Save size={17} />}
              Save Receiver
            </button>
          </div>
        )}
      </Section>

      <Section title="4. AWB Allocation">
        <div className="flex flex-wrap gap-6">
          {[
            ["AUTO", "Automatic Allocation"],
            ["MANUAL", "Enter or select AWB"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="awbMode"
                checked={form.awbMode === value}
                onChange={() => update("awbMode", value)}
              />
              {label}
            </label>
          ))}
        </div>

        {form.awbMode === "AUTO" ? (
          <p className="mt-4 rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
            An available Client AWB will be allocated automatically
            when the booking is confirmed.
          </p>
        ) : (
          <div className="mt-4 max-w-lg space-y-3">
            <Field label="Enter registered AWB">
              <input className={input} value={form.awbNumber} disabled={Boolean(form.clientAWB)}
                onChange={(event) => update("awbNumber", event.target.value)} />
            </Field>
            <Field label="Or select an available AWB">
              <select
                className={input}
                disabled={loadingAWBs || Boolean(form.awbNumber.trim())}
                value={form.clientAWB}
                onChange={(e) => update("clientAWB", e.target.value)}
              >
                <option value="">Select AWB</option>
                {awbs.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.awbNumber}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        <p className="mt-3 text-sm text-slate-500">
          Available AWBs: {loadingAWBs ? "Loading..." : awbs.length}
        </p>
      </Section>

      <Section title="5. Shipment Details">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Destination *">
            <input
              className={`${input} uppercase`}
              required
              value={form.destination}
              onChange={(e) => update("destination", e.target.value)}
            />
          </Field>

          <Field label="Shipment Type *">
            <select
              className={input}
              value={form.shipmentType}
              onChange={(e) => update("shipmentType", e.target.value)}
            >
              <option value="DOCUMENT">Document</option>
              <option value="NON_DOCUMENT">Non Document</option>
              <option value="PARCEL">Parcel</option>
            </select>
          </Field>

          <Field label="Mode *">
            <select
              className={input}
              value={form.mode}
              onChange={(e) => update("mode", e.target.value)}
            >
              <option value="AIR">Air</option>
              <option value="SURFACE">Surface</option>
            </select>
          </Field>

          <Field label="Weight (grams) *">
            <input
              type="number"
              min="1"
              step="1"
              required
              className={input}
              value={form.weightGrams}
              onChange={(e) => update("weightGrams", e.target.value)}
            />
          </Field>

          <Field label="Pieces *">
            <input
              type="number"
              min="1"
              step="1"
              required
              className={input}
              value={form.pieces}
              onChange={(e) => update("pieces", e.target.value)}
            />
          </Field>

          <Field label="Declared Value (₹)">
            <input
              type="number"
              min="0"
              step="0.01"
              className={input}
              value={form.declaredValue}
              onChange={(e) => update("declaredValue", e.target.value)}
            />
          </Field>

          <Field label="Contents">
            <input
              className={input}
              value={form.contents}
              onChange={(e) => update("contents", e.target.value)}
            />
          </Field>

          <Field label="Remarks">
            <input
              className={input}
              value={form.remarks}
              onChange={(e) => update("remarks", e.target.value)}
            />
          </Field>
        </div>
      </Section>

      <Section title="6. Credit Tariff Calculation">
        <button
          type="button"
          onClick={calculateTariff}
          disabled={calculating || saving}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-white disabled:opacity-50"
        >
          {calculating
            ? <Loader2 size={17} className="animate-spin" />
            : <Calculator size={17} />}
          Calculate Tariff
        </button>

        {calculation?.charges && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Base Rate", calculation.charges.baseRate],
              ["Freight", calculation.charges.freight],
              ["Fuel Surcharge", calculation.charges.fuelSurcharge],
              ["GST", calculation.charges.gstAmount],
              ["Grand Total", calculation.charges.totalAmount],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-xl font-bold">{money(value)}</p>
              </div>
            ))}
          </div>
        )}
      </Section>

      <label className="flex items-center gap-2 rounded-xl border bg-white p-4 text-sm">
        <input type="checkbox" checked={form.whatsappConsent}
          onChange={(event) => update("whatsappConsent", event.target.checked)} />
        Both contacts opted in to WhatsApp booking slips
      </label>
      <div className="flex flex-wrap justify-end gap-3 rounded-xl border bg-white p-5">
        <button
          type="button"
          onClick={resetForm}
          disabled={saving}
          className="flex items-center gap-2 rounded-lg border px-5 py-3"
        >
          <RefreshCw size={17} /> Reset
        </button>

        <button
          type="submit"
          disabled={
            saving || calculating || !calculation ||
            !form.receiverId || !form.receiverAddressId ||
            (form.awbMode === "MANUAL" && !form.clientAWB && !form.awbNumber.trim())
          }
          className="flex items-center gap-2 rounded-lg bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {saving
            ? <Loader2 size={17} className="animate-spin" />
            : <Save size={17} />}
          Confirm Credit Booking
        </button>
      </div>
    </form>
  );
}
