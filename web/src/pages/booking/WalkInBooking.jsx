import PaymentLinkButton from "./PaymentLinkButton";

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  PackagePlus,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Calculator,
  Loader2,
  Search,
  UserRound,
  MapPin,
  Plus,
} from "lucide-react";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const initialForm = {
  courier: "",
  awbId: "",

  senderName: "",
  senderMobile: "",
  senderEmail: "",
  senderAddress: "",
  senderPincode: "",

  receiverEmail: "",
  receiverName: "",
  receiverMobile: "",
  receiverAddress: "",
  receiverCity: "",
  receiverState: "",
  receiverPincode: "",

  shipmentType: "DOCUMENT",
  mode: "AIR",
  weightGrams: "",
  pieces: "1",
  declaredValue: "0",
  description: "",

  paymentMode: "CASH",
  whatsappConsent: false,
  cashReceived: false,
  remarks: "",
};

const emptyReceiver = {
  receiverEmail: "",
  receiverName: "",
  receiverMobile: "",
  receiverAddress: "",
  receiverCity: "",
  receiverState: "",
  receiverPincode: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 " +
  "text-sm text-slate-800 outline-none transition " +
  "focus:border-blue-500 focus:ring-2 focus:ring-blue-100 " +
  "disabled:bg-slate-100";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg " +
  "px-5 py-2.5 text-sm font-semibold transition " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const digitsOnly = (value, length) =>
  String(value ?? "").replace(/\D/g, "").slice(0, length);

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

const extractCouriers = (result) => {
  const candidates = [
    result,
    result?.data,
    result?.couriers,
    result?.data?.couriers,
    result?.items,
    result?.data?.items,
  ];

  return candidates.find(Array.isArray) || [];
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

function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder = "",
  maxLength,
  min,
  disabled = false,
  inputMode,
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && (
          <span className="ml-1 text-red-500">*</span>
        )}
      </span>

      <input
        name={name}
        type={type}
        value={value ?? ""}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        maxLength={maxLength}
        min={min}
        disabled={disabled}
        inputMode={inputMode}
        className={inputClass}
      />
    </label>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  options = [],
  required = false,
  disabled = false,
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && (
          <span className="ml-1 text-red-500">*</span>
        )}
      </span>

      <select
        name={name}
        value={value ?? ""}
        onChange={onChange}
        required={required}
        disabled={disabled}
        className={inputClass}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Section({ number, title, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-700">
          {number}
        </span>
        <h2 className="text-base font-semibold text-slate-800">
          {title}
        </h2>
      </div>

      <div className="p-5">{children}</div>
    </section>
  );
}

function ChargeRow({ label, value, strong = false }) {
  return (
    <div
      className={`flex items-center justify-between gap-4 ${
        strong ? "text-lg font-bold" : "text-sm"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-nums">
        {formatMoney(value)}
      </span>
    </div>
  );
}

export default function WalkInBooking() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ ...initialForm });

  const [couriers, setCouriers] = useState([]);
  const [courierLoading, setCourierLoading] = useState(true);
  const [courierError, setCourierError] = useState("");

  const [awbMethod, setAwbMethod] = useState("AUTO");
  const [manualAwbNumber, setManualAwbNumber] = useState("");
  const [awbChecking, setAwbChecking] = useState(false);
  const [awbVerified, setAwbVerified] = useState(false);
  const [awbMessage, setAwbMessage] = useState("");
  const [selectedAwbNumber, setSelectedAwbNumber] = useState("");

  const [senderLoading, setSenderLoading] = useState(false);
  const [senderFound, setSenderFound] = useState(false);
  const [senderMessage, setSenderMessage] = useState("");
  const [recentReceivers, setRecentReceivers] = useState([]);
  const [selectedReceiver, setSelectedReceiver] = useState("NEW");

  const [receiverLoading, setReceiverLoading] = useState(false);
  const [receiverFound, setReceiverFound] = useState(false);
  const [receiverMessage, setReceiverMessage] = useState("");

  const [tariffLoading, setTariffLoading] = useState(false);
  const [tariffError, setTariffError] = useState("");
  const [tariffResult, setTariffResult] = useState(null);

  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const awbRequestRef = useRef(0);
  const tariffRequestRef = useRef(0);
  const senderLookupRef = useRef(0);
  const receiverLookupRef = useRef(0);

  const formRef = useRef(form);
  formRef.current = form;

  const awbKey = [
    form.courier,
    form.shipmentType,
    awbMethod,
    manualAwbNumber.trim(),
  ].join("|");

  const tariffKey = [
    form.courier,
    form.receiverCity.trim().toUpperCase(),
    form.shipmentType,
    form.mode,
    form.weightGrams,
  ].join("|");

  const awbSelectionRef = useRef(awbKey);
  const tariffSelectionRef = useRef(tariffKey);

  awbSelectionRef.current = awbKey;
  tariffSelectionRef.current = tariffKey;

  // ==================================================
  // LOAD COURIERS
  // ==================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadCouriers() {
      try {
        setCourierLoading(true);
        setCourierError("");

        const result = await apiRequest("/api/couriers", {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setCouriers(extractCouriers(result));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setCourierError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCourierLoading(false);
        }
      }
    }

    loadCouriers();

    return () => controller.abort();
  }, []);

  // ==================================================
  // RESET HELPERS
  // ==================================================

  const clearAWB = () => {
    awbRequestRef.current += 1;

    setAwbChecking(false);
    setAwbVerified(false);
    setAwbMessage("");
    setSelectedAwbNumber("");

    setForm((previous) => ({
      ...previous,
      awbId: "",
    }));
  };

  const clearTariff = () => {
    tariffRequestRef.current += 1;

    setTariffLoading(false);
    setTariffError("");
    setTariffResult(null);
  };

  const clearSenderHistory = () => {
    senderLookupRef.current += 1;

    setSenderLoading(false);
    setSenderFound(false);
    setSenderMessage("");
    setRecentReceivers([]);
    setSelectedReceiver("NEW");
  };

  const clearReceiverHistory = () => {
    receiverLookupRef.current += 1;

    setReceiverLoading(false);
    setReceiverFound(false);
    setReceiverMessage("");
  };

  const resetForm = () => {
    awbRequestRef.current += 1;
    tariffRequestRef.current += 1;
    senderLookupRef.current += 1;
    receiverLookupRef.current += 1;

    setForm({ ...initialForm });

    setAwbMethod("AUTO");
    setManualAwbNumber("");
    setAwbChecking(false);
    setAwbVerified(false);
    setAwbMessage("");
    setSelectedAwbNumber("");

    setSenderLoading(false);
    setSenderFound(false);
    setSenderMessage("");
    setRecentReceivers([]);
    setSelectedReceiver("NEW");

    setReceiverLoading(false);
    setReceiverFound(false);
    setReceiverMessage("");

    setTariffLoading(false);
    setTariffError("");
    setTariffResult(null);

    setBookingError("");
  };

  // ==================================================
  // UPDATE FORM FIELDS
  // ==================================================

  const updateField = (event) => {
    if (bookingLoading) return;

    const { name } = event.target;
    let { value } = event.target;

    if (["senderMobile", "receiverMobile"].includes(name)) {
      value = digitsOnly(value, 10);
    }

    if (["senderPincode", "receiverPincode"].includes(name)) {
      value = digitsOnly(value, 6);
    }

    const awbChanged = [
      "courier",
      "shipmentType",
    ].includes(name);

    const tariffChanged = [
      "courier",
      "receiverCity",
      "shipmentType",
      "mode",
      "weightGrams",
    ].includes(name);

    if (awbChanged) {
      clearAWB();
      setManualAwbNumber("");
    }

    if (tariffChanged) {
      clearTariff();
    }

    // Sender mobile changed:
    // clear previous sender and receiver snapshots.
    if (name === "senderMobile") {
      clearSenderHistory();
      clearReceiverHistory();
      clearTariff();

      setForm((previous) => ({
        ...previous,
        senderMobile: value,
        senderName: "",
        senderEmail: "",
        senderAddress: "",
        senderPincode: "",
        ...emptyReceiver,
      }));

      setBookingError("");
      return;
    }

    // Receiver mobile changed:
    // clear previous receiver details.
    if (name === "receiverMobile") {
      clearReceiverHistory();
      clearTariff();

      setSelectedReceiver("NEW");

      setForm((previous) => ({
        ...previous,
        receiverMobile: value,
        receiverEmail: "",
        receiverName: "",
        receiverAddress: "",
        receiverCity: "",
        receiverState: "",
        receiverPincode: "",
      }));

      setBookingError("");
      return;
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(awbChanged ? { awbId: "" } : {}),
    }));

    setBookingError("");
  };

  const field = (name) => ({
    name,
    value: form[name],
    onChange: updateField,
    disabled: bookingLoading,
  });

  // ==================================================
  // AUTOMATIC SENDER MOBILE LOOKUP
  // ==================================================

  useEffect(() => {
    const mobile = form.senderMobile;

    if (!/^\d{10}$/.test(mobile)) {
      return;
    }

    const requestId = ++senderLookupRef.current;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        setSenderLoading(true);
        setSenderMessage("");

        const result = await apiRequest(
          `/api/walk-in-bookings/sender-history/${mobile}`,
          { signal: controller.signal }
        );

        if (
          controller.signal.aborted ||
          requestId !== senderLookupRef.current ||
          formRef.current.senderMobile !== mobile
        ) {
          return;
        }

        const found = Boolean(result.senderFound);
        const sender = result.sender || {};
        const receivers = Array.isArray(result.recentReceivers)
          ? result.recentReceivers.slice(0, 3)
          : [];

        setSenderFound(found);
        setRecentReceivers(receivers);
        setSelectedReceiver("NEW");

        if (found) {
          setForm((previous) => ({
            ...previous,
            senderName: sender.name || "",
            senderEmail: sender.email || "",
            senderAddress: sender.address || "",
            senderPincode: sender.pincode || "",
          }));

          setSenderMessage(
            "Existing sender found. Details populated automatically."
          );
        } else {
          setSenderMessage(
            "New sender. Please enter sender details."
          );
        }
      } catch (error) {
        if (
          !controller.signal.aborted &&
          requestId === senderLookupRef.current
        ) {
          setSenderMessage(
            `Sender lookup failed: ${error.message}`
          );
        }
      } finally {
        if (
          !controller.signal.aborted &&
          requestId === senderLookupRef.current
        ) {
          setSenderLoading(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.senderMobile]);

  // ==================================================
  // AUTOMATIC RECEIVER MOBILE LOOKUP
  // ==================================================

  useEffect(() => {
    const mobile = form.receiverMobile;

    if (!/^\d{10}$/.test(mobile)) {
      return;
    }

    const requestId = ++receiverLookupRef.current;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        setReceiverLoading(true);
        setReceiverMessage("");

        const result = await apiRequest(
          `/api/walk-in-bookings/receiver-history/${mobile}`,
          { signal: controller.signal }
        );

        if (
          controller.signal.aborted ||
          requestId !== receiverLookupRef.current ||
          formRef.current.receiverMobile !== mobile
        ) {
          return;
        }

        if (result.receiverFound && result.receiver) {
          const receiver = result.receiver;

          setReceiverFound(true);

          setForm((previous) => ({
            ...previous,
            receiverEmail: receiver.email || "",
            receiverName: receiver.name || "",
            receiverAddress: receiver.address || "",
            receiverCity: receiver.city || "",
            receiverState: receiver.state || "",
            receiverPincode: receiver.pincode || "",
          }));

          clearTariff();

          setReceiverMessage(
            "Existing receiver found. Details populated automatically."
          );
        } else {
          setReceiverFound(false);

          setReceiverMessage(
            "New receiver. Please enter receiver details."
          );
        }
      } catch (error) {
        if (
          !controller.signal.aborted &&
          requestId === receiverLookupRef.current
        ) {
          setReceiverFound(false);
          setReceiverMessage(
            `Receiver lookup failed: ${error.message}`
          );
        }
      } finally {
        if (
          !controller.signal.aborted &&
          requestId === receiverLookupRef.current
        ) {
          setReceiverLoading(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.receiverMobile]);

  // ==================================================
  // SELECT PREVIOUS RECEIVER / ADD NEW
  // ==================================================

  const chooseReceiver = (receiverId) => {
    if (bookingLoading) return;

    clearReceiverHistory();
    clearTariff();
    setSelectedReceiver(receiverId);

    if (receiverId === "NEW") {
      setForm((previous) => ({
        ...previous,
        ...emptyReceiver,
      }));
      return;
    }

    const receiver = recentReceivers.find(
      (item) => item.id === receiverId
    );

    if (!receiver) return;

    // Choosing a receiver fills all fields.
    // The automatic lookup may run again for that mobile,
    // ensuring the latest receiver snapshot is loaded.
    setForm((previous) => ({
      ...previous,
      receiverEmail: receiver.email || "",
      receiverName: receiver.name || "",
      receiverMobile: receiver.mobile || "",
      receiverAddress: receiver.address || "",
      receiverCity: receiver.city || "",
      receiverState: receiver.state || "",
      receiverPincode: receiver.pincode || "",
    }));
  };

  // ==================================================
  // AWB METHOD
  // ==================================================

  const changeAWBMethod = (method) => {
    if (bookingLoading) return;

    setAwbMethod(method);
    setManualAwbNumber("");
    clearAWB();
  };

  // ==================================================
  // CHECK AWB AVAILABILITY
  // ==================================================

  const checkAWB = async () => {
    if (bookingLoading || awbChecking) return;

    if (!form.courier) {
      setAwbMessage("Please select a courier.");
      return;
    }

    if (
      awbMethod === "MANUAL" &&
      !manualAwbNumber.trim()
    ) {
      setAwbMessage("Please enter an AWB number.");
      return;
    }

    const requestId = ++awbRequestRef.current;
    const requestKey = awbKey;

    setAwbChecking(true);
    setAwbVerified(false);
    setAwbMessage("");
    setSelectedAwbNumber("");

    setForm((previous) => ({
      ...previous,
      awbId: "",
    }));

    try {
      const result = await apiRequest(
        "/api/awb-selection/select",
        {
          method: "POST",
          body: JSON.stringify({
            courier: form.courier,
            shipmentType: form.shipmentType,
            method: awbMethod,
            ...(awbMethod === "MANUAL"
              ? { awbNumber: manualAwbNumber.trim() }
              : {}),
          }),
        }
      );

      if (
        requestId !== awbRequestRef.current ||
        requestKey !== awbSelectionRef.current
      ) {
        return;
      }

      if (!result.data?.awbId || !result.data?.awbNumber) {
        throw new Error("Incomplete AWB details received.");
      }

      setForm((previous) => ({
        ...previous,
        awbId: result.data.awbId,
      }));

      setSelectedAwbNumber(result.data.awbNumber);
      setAwbVerified(true);
      setAwbMessage(
        `AWB ${result.data.awbNumber} is available.`
      );
    } catch (error) {
      if (
        requestId === awbRequestRef.current &&
        requestKey === awbSelectionRef.current
      ) {
        setAwbVerified(false);
        setAwbMessage(error.message);
      }
    } finally {
      if (
        requestId === awbRequestRef.current &&
        requestKey === awbSelectionRef.current
      ) {
        setAwbChecking(false);
      }
    }
  };

  // ==================================================
  // CALCULATE TARIFF
  // ==================================================

  const calculateBookingTariff = async () => {
    if (bookingLoading || tariffLoading) return;

    setTariffError("");
    setTariffResult(null);

    if (!form.courier) {
      setTariffError("Please select a courier.");
      return;
    }

    if (!form.receiverCity.trim()) {
      setTariffError(
        "Please enter receiver city / destination."
      );
      return;
    }

    const weight = Number(form.weightGrams);

    if (
      !form.weightGrams ||
      !Number.isSafeInteger(weight) ||
      weight < 1
    ) {
      setTariffError(
        "Enter a valid weight in whole grams."
      );
      return;
    }

    const requestId = ++tariffRequestRef.current;
    const requestKey = tariffKey;

    setTariffLoading(true);

    try {
      const result = await apiRequest(
        "/api/tariff-calculator/calculate",
        {
          method: "POST",
          body: JSON.stringify({
            courier: form.courier,
            destination: form.receiverCity.trim(),
            shipmentType: form.shipmentType,
            mode: form.mode,
            shipmentWeight: weight,
          }),
        }
      );

      if (
        requestId !== tariffRequestRef.current ||
        requestKey !== tariffSelectionRef.current
      ) {
        return;
      }

      if (
        !result.charges ||
        !Number.isFinite(
          Number(result.charges.totalAmount)
        )
      ) {
        throw new Error(
          "Invalid tariff charge details received."
        );
      }

      setTariffResult(result);
    } catch (error) {
      if (
        requestId === tariffRequestRef.current &&
        requestKey === tariffSelectionRef.current
      ) {
        setTariffError(error.message);
      }
    } finally {
      if (
        requestId === tariffRequestRef.current &&
        requestKey === tariffSelectionRef.current
      ) {
        setTariffLoading(false);
      }
    }
  };

  // ==================================================
  // CREATE BOOKING
  // ==================================================

  const createBooking = async () => {
    if (bookingLoading) return;

    setBookingError("");
    setBookingSuccess(null);

    if (
      senderLoading ||
      receiverLoading ||
      awbChecking ||
      tariffLoading
    ) {
      setBookingError(
        "Please wait until all lookups are completed."
      );
      return;
    }

    if (!form.courier || !form.awbId || !awbVerified) {
      setBookingError(
        "Please select a courier and verify an available AWB."
      );
      return;
    }

    if (!tariffResult?.charges) {
      setBookingError(
        "Please calculate the tariff before creating the booking."
      );
      return;
    }

    const requiredFields = [
      ["senderName", "Sender name"],
      ["senderMobile", "Sender mobile"],
      ["senderAddress", "Sender address"],
      ["senderPincode", "Sender pincode"],
      ["receiverName", "Receiver name"],
      ["receiverMobile", "Receiver mobile"],
      ["receiverAddress", "Receiver address"],
      ["receiverCity", "Receiver city"],
      ["receiverPincode", "Receiver pincode"],
    ];

    for (const [key, label] of requiredFields) {
      if (!String(form[key] ?? "").trim()) {
        setBookingError(`${label} is required.`);
        return;
      }
    }

    if (
      !/^\d{10}$/.test(form.senderMobile) ||
      !/^\d{10}$/.test(form.receiverMobile)
    ) {
      setBookingError(
        "Mobile numbers must contain exactly 10 digits."
      );
      return;
    }

    if (
      !/^\d{6}$/.test(form.senderPincode) ||
      !/^\d{6}$/.test(form.receiverPincode)
    ) {
      setBookingError(
        "Pincodes must contain exactly 6 digits."
      );
      return;
    }

    const weight = Number(form.weightGrams);
    const pieces = Number(form.pieces);
    const declaredValue = Number(form.declaredValue);

    if (
      !Number.isSafeInteger(weight) ||
      weight < 1
    ) {
      setBookingError(
        "Enter a valid shipment weight."
      );
      return;
    }

    if (
      !Number.isSafeInteger(pieces) ||
      pieces < 1
    ) {
      setBookingError(
        "Number of pieces must be at least 1."
      );
      return;
    }

    if (
      !Number.isFinite(declaredValue) ||
      declaredValue < 0
    ) {
      setBookingError(
        "Declared value cannot be negative."
      );
      return;
    }

    const payload = {
      courier: form.courier,
      awbId: form.awbId,

      sender: {
        name: form.senderName.trim(),
        mobile: form.senderMobile.trim(),
        email: form.senderEmail.trim(),
        address: form.senderAddress.trim(),
        pincode: form.senderPincode.trim(),
      },

      receiver: {
        name: form.receiverName.trim(),
        email: form.receiverEmail.trim(),
        mobile: form.receiverMobile.trim(),
        address: form.receiverAddress.trim(),
        city: form.receiverCity.trim(),
        state: form.receiverState.trim(),
        pincode: form.receiverPincode.trim(),
      },

      shipmentType: form.shipmentType,
      mode: form.mode,
      weightGrams: weight,
      pieces,
      declaredValue,
      description: form.description.trim(),
      paymentMode: form.paymentMode,
      whatsappConsent: form.whatsappConsent,
      cashReceived: form.cashReceived,
      remarks: form.remarks.trim(),
    };

    try {
      setBookingLoading(true);

      const result = await apiRequest(
        "/api/walk-in-bookings",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );

      const savedBooking =
        result.booking ||
        result.data?.booking ||
        result.data;

      const confirmation = {
        booking: savedBooking,
        bookingNumber:
          savedBooking?.bookingNumber ||
          "Booking created",
        awbNumber:
          savedBooking?.awbNumber ||
          selectedAwbNumber,
        totalAmount:
          savedBooking?.charges?.totalAmount ??
          tariffResult.charges.totalAmount,
      };

      resetForm();
      setBookingSuccess(confirmation);
    } catch (error) {
      setBookingError(
        error.message || "Unable to create booking."
      );
    } finally {
      setBookingLoading(false);
    }
  };

  const charges = tariffResult?.charges;

  // ==================================================
  // PAGE
  // ==================================================

  return (
    <div className="w-full min-w-0 space-y-5 pb-8">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <PackagePlus size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Walk-in Courier Booking
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Sender and Receiver Auto Lookup
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          className={`${buttonClass} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </button>
      </div>

      {/* SUCCESS */}
      {bookingSuccess && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-5">
          <div className="flex items-center gap-2 text-green-800">
            <CheckCircle2 size={22} />
            <h2 className="text-lg font-bold">
              Booking Created Successfully!
            </h2>
          </div>

          <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
            <div>
              <p className="text-green-700">
                Booking Number
              </p>
              <p className="font-bold text-green-950">
                {bookingSuccess.bookingNumber}
              </p>
            </div>

            <div>
              <p className="text-green-700">
                AWB Number
              </p>
              <p className="font-bold text-green-950">
                {bookingSuccess.awbNumber}
              </p>
            </div>

            <div>
              <p className="text-green-700">
                Total Amount
              </p>
              <p className="font-bold text-green-950">
                {formatMoney(
                  bookingSuccess.totalAmount
                )}
              </p>
            </div>
          </div>
          {bookingSuccess.booking && <PaymentLinkButton key={bookingSuccess.booking._id} booking={bookingSuccess.booking} />}
          <button type="button" className="mt-3 text-sm font-semibold text-blue-800 underline"
            onClick={() => navigate("/booking/register")}>Open register to print</button>
        </div>
      )}

      {bookingError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle
            size={19}
            className="shrink-0"
          />
          <span>{bookingError}</span>
        </div>
      )}

      {/* SECTION 1 */}
      <Section
        number="1"
        title="Courier and Airwaybill"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Select Courier *
            </label>

            <select
              name="courier"
              value={form.courier}
              onChange={updateField}
              disabled={
                courierLoading || bookingLoading
              }
              className={inputClass}
            >
              <option value="">
                {courierLoading
                  ? "Loading couriers..."
                  : "-- Select Courier --"}
              </option>

              {couriers.map((courier) => (
                <option
                  key={courier._id}
                  value={courier._id}
                >
                  {courier.courierName ||
                    courier.name ||
                    courier.companyName ||
                    courier._id}
                </option>
              ))}
            </select>

            {courierError && (
              <p className="mt-2 text-sm text-red-600">
                {courierError}
              </p>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-700">
              AWB Selection Method *
            </p>

            <div className="flex flex-wrap gap-4">
              {["AUTO", "MANUAL"].map((method) => (
                <label
                  key={method}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="radio"
                    checked={awbMethod === method}
                    disabled={bookingLoading}
                    onChange={() =>
                      changeAWBMethod(method)
                    }
                  />

                  {method === "AUTO"
                    ? "Auto Assign AWB"
                    : "Enter AWB Manually"}
                </label>
              ))}
            </div>

            {awbMethod === "MANUAL" && (
              <input
                type="text"
                value={manualAwbNumber}
                disabled={bookingLoading}
                onChange={(event) => {
                  setManualAwbNumber(
                    event.target.value
                  );
                  clearAWB();
                }}
                placeholder="Type or scan AWB number"
                className={inputClass}
              />
            )}

            <button
              type="button"
              onClick={checkAWB}
              disabled={
                bookingLoading ||
                !form.courier ||
                awbChecking ||
                (awbMethod === "MANUAL" &&
                  !manualAwbNumber.trim())
              }
              className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
            >
              <RefreshCw
                size={16}
                className={
                  awbChecking ? "animate-spin" : ""
                }
              />

              {awbChecking
                ? "Checking..."
                : awbMethod === "AUTO"
                ? "Auto Assign Available AWB"
                : "Check AWB Availability"}
            </button>

            {awbMessage && (
              <div
                className={`rounded-lg border p-3 text-sm ${
                  awbVerified
                    ? "border-green-200 bg-green-50 text-green-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {awbMessage}
              </div>
            )}

            {awbVerified && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                <p className="text-xs text-blue-600">
                  Selected AWB Number
                </p>

                <p className="mt-1 text-lg font-bold text-blue-900">
                  {selectedAwbNumber}
                </p>
              </div>
            )}
          </div>
        </div>
      </Section>

      {/* SECTION 2 - SENDER */}
      <Section number="2" title="Sender Details">
        <div className="mb-5 rounded-lg border border-blue-100 bg-blue-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-900">
            <Search size={18} />
            Sender Mobile Lookup
          </div>

          <p className="mt-1 text-xs text-blue-700">
            Enter 10 digits to automatically retrieve
            existing sender details and the last three
            receivers.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div>
            <Field
              label="Sender Mobile Number"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              required
              {...field("senderMobile")}
            />

            {senderLoading && (
              <p className="mt-2 flex items-center gap-2 text-sm text-blue-600">
                <Loader2
                  size={15}
                  className="animate-spin"
                />
                Searching sender history...
              </p>
            )}

            {!senderLoading && senderMessage && (
              <p
                className={`mt-2 text-sm ${
                  senderFound
                    ? "text-green-700"
                    : "text-slate-600"
                }`}
              >
                {senderMessage}
              </p>
            )}
          </div>

          <Field
            label="Sender Name"
            required
            {...field("senderName")}
          />

          <Field
            label="Email"
            type="email"
            {...field("senderEmail")}
          />

          <Field
            label="Pincode"
            inputMode="numeric"
            maxLength={6}
            required
            {...field("senderPincode")}
          />

          <div className="md:col-span-2">
            <Field
              label="Sender Address"
              required
              {...field("senderAddress")}
            />
          </div>
        </div>
      </Section>

      {/* SECTION 3 - RECEIVER */}
      <Section number="3" title="Receiver Details">
        <div className="mb-5 rounded-lg border border-blue-100 bg-blue-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-900">
            <Search size={18} />
            Receiver Mobile Lookup
          </div>

          <p className="mt-1 text-xs text-blue-700">
            Enter the receiver's 10-digit mobile number.
            If previously booked, name, address, city,
            state and pincode will fill automatically.
          </p>
        </div>

        {/* LAST THREE RECEIVERS */}
        {recentReceivers.length > 0 && (
          <div className="mb-6 space-y-3">
            <div className="flex items-center gap-2">
              <UserRound
                size={19}
                className="text-blue-600"
              />

              <h3 className="font-semibold text-slate-800">
                Last 3 Receivers for This Sender
              </h3>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {recentReceivers.map((receiver) => {
                const selected =
                  selectedReceiver === receiver.id;

                return (
                  <button
                    key={receiver.id}
                    type="button"
                    disabled={bookingLoading}
                    onClick={() =>
                      chooseReceiver(receiver.id)
                    }
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                        : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {receiver.name}
                      </span>

                      {selected && (
                        <CheckCircle2
                          size={19}
                          className="text-blue-600"
                        />
                      )}
                    </div>

                    <p className="mt-2 text-sm text-slate-600">
                      {receiver.mobile}
                    </p>

                    <p className="mt-2 flex items-start gap-1 text-xs text-slate-500">
                      <MapPin
                        size={14}
                        className="shrink-0"
                      />
                      {receiver.address},{" "}
                      {receiver.city},{" "}
                      {receiver.pincode}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {form.senderMobile.length === 10 && (
          <button
            type="button"
            onClick={() =>
              chooseReceiver("NEW")
            }
            disabled={bookingLoading}
            className={`mb-5 inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold ${
              selectedReceiver === "NEW"
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-slate-300 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Plus size={17} />
            Add New Receiver
          </button>
        )}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {/* RECEIVER MOBILE IS FIRST */}
          <div>
            <Field
              label="Receiver Mobile Number"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              required
              {...field("receiverMobile")}
            />

            {receiverLoading && (
              <p className="mt-2 flex items-center gap-2 text-sm text-blue-600">
                <Loader2
                  size={15}
                  className="animate-spin"
                />
                Searching receiver details...
              </p>
            )}

            {!receiverLoading && receiverMessage && (
              <p
                className={`mt-2 text-sm ${
                  receiverFound
                    ? "text-green-700"
                    : "text-slate-600"
                }`}
              >
                {receiverMessage}
              </p>
            )}
          </div>

          <Field
            label="Receiver Name"
            required
            {...field("receiverName")}
          />
          <Field label="Receiver email" type="email" {...field("receiverEmail")} />

          <Field
            label="City / Destination"
            required
            {...field("receiverCity")}
          />

          <Field
            label="State"
            {...field("receiverState")}
          />

          <Field
            label="Pincode"
            inputMode="numeric"
            maxLength={6}
            required
            {...field("receiverPincode")}
          />

          <div className="md:col-span-2 xl:col-span-3">
            <Field
              label="Receiver Address"
              required
              {...field("receiverAddress")}
            />
          </div>
        </div>
      </Section>

      {/* SECTION 4 - SHIPMENT */}
      <Section number="4" title="Shipment Details">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SelectField
            label="Shipment Type"
            {...field("shipmentType")}
            options={[
              {
                value: "DOCUMENT",
                label: "Document",
              },
              {
                value: "NON_DOCUMENT",
                label: "Non Document",
              },
              {
                value: "PARCEL",
                label: "Parcel",
              },
            ]}
          />

          <SelectField
            label="Shipment Mode"
            {...field("mode")}
            options={[
              { value: "AIR", label: "Air" },
              {
                value: "SURFACE",
                label: "Surface",
              },
            ]}
          />

          <Field
            label="Weight (Grams)"
            type="number"
            min="1"
            required
            {...field("weightGrams")}
          />

          <Field
            label="Number of Pieces"
            type="number"
            min="1"
            {...field("pieces")}
          />

          <Field
            label="Declared Value (₹)"
            type="number"
            min="0"
            {...field("declaredValue")}
          />

          <Field
            label="Description"
            {...field("description")}
          />
        </div>
      </Section>

      {/* SECTION 5 - PAYMENT */}
      <Section number="5" title="Payment Details">
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Payment Mode"
            {...field("paymentMode")}
            options={[
              {
                value: "CASH",
                label: "Cash",
              },
              { value: "UPI", label: "UPI" },
              {
                value: "CARD",
                label: "Card",
              },
            ]}
          />

          <Field
            label="Remarks"
            {...field("remarks")}
          />
        </div>
      </Section>

      <div className="flex flex-wrap gap-4 rounded-xl border bg-white p-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.whatsappConsent}
            onChange={(event) => setForm({ ...form, whatsappConsent: event.target.checked })} />
          Both contacts opted in to WhatsApp booking slips
        </label>
        {form.paymentMode === "CASH" && <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.cashReceived}
            onChange={(event) => setForm({ ...form, cashReceived: event.target.checked })} />
          Cash collected
        </label>}
      </div>
      {/* SECTION 6 - TARIFF */}
      <Section number="6" title="Tariff Calculation">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Calculate charges using your active
              Walk-in Tariff Master.
            </p>

            <button
              type="button"
              onClick={calculateBookingTariff}
              disabled={
                tariffLoading ||
                bookingLoading ||
                receiverLoading
              }
              className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
            >
              {tariffLoading ? (
                <Loader2
                  size={17}
                  className="animate-spin"
                />
              ) : (
                <Calculator size={17} />
              )}

              {tariffLoading
                ? "Calculating..."
                : "Calculate Tariff"}
            </button>
          </div>

          {tariffError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {tariffError}
            </div>
          )}

          {charges && (
            <div className="mx-auto max-w-2xl space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-green-700">
                <CheckCircle2 size={19} />

                <span className="text-sm font-semibold">
                  Tariff calculated successfully
                </span>
              </div>

              <ChargeRow
                label="Freight Charges"
                value={
                  charges.freight ??
                  charges.freightCharge ??
                  0
                }
              />

              <ChargeRow
                label="Fuel Surcharge"
                value={charges.fuelSurcharge}
              />

              <ChargeRow
                label="GST"
                value={charges.gstAmount}
              />

              <ChargeRow
                label="Other Charges"
                value={charges.otherCharges}
              />

              <div className="border-t border-slate-300 pt-3">
                <ChargeRow
                  label="Total Booking Amount"
                  value={charges.totalAmount}
                  strong
                />
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* ACTIONS */}
      <div className="flex flex-wrap justify-end gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <button
          type="button"
          onClick={() => {
            if (bookingLoading) return;
            resetForm();
            setBookingSuccess(null);
          }}
          disabled={bookingLoading}
          className={`${buttonClass} border border-slate-300 text-slate-700 hover:bg-slate-50`}
        >
          <RotateCcw size={16} />
          Clear Form
        </button>

        <button
          type="button"
          onClick={createBooking}
          disabled={
            bookingLoading ||
            awbChecking ||
            tariffLoading ||
            senderLoading ||
            receiverLoading ||
            !form.courier ||
            !form.awbId ||
            !awbVerified ||
            !tariffResult?.charges
          }
          className={`${buttonClass} bg-emerald-600 text-white hover:bg-emerald-700`}
        >
          {bookingLoading ? (
            <Loader2
              size={17}
              className="animate-spin"
            />
          ) : (
            <PackagePlus size={17} />
          )}

          {bookingLoading
            ? "Creating Booking..."
            : "Create Booking"}
        </button>
      </div>
    </div>
  );
}
