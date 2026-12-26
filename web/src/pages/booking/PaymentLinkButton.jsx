import { useState } from "react";
import api from "../../services/api";

export default function PaymentLinkButton({ booking }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!booking?._id || !["UPI", "CARD"].includes(booking.paymentMode) || booking.paymentStatus === "PAID") return null;
  async function getLink() {
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post("/payments/walk-in/" + booking._id + "/link", {});
      setUrl(data.url);
    } catch (failure) {
      setError(failure.response?.data?.message || "Could not create the payment link.");
    } finally { setBusy(false); }
  }
  return <div className="mt-3 space-y-2">
    {url ? <a className="inline-flex rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white" href={url}
      target="_blank" rel="noreferrer">Open payment checkout ↗</a>
      : <button type="button" disabled={busy} onClick={getLink} className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold text-blue-700">
        {busy ? "Preparing checkout…" : "Get online payment link"}
      </button>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </div>;
}
