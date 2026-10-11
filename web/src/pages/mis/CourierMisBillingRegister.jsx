
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "").replace(/\/api$/, "");

function authHeaders() {
  const token = localStorage.getItem("token");
  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
}

async function request(path) {
  const response = await fetch(`${API}/api${path}`, {
    headers: authHeaders(),
  });

  const data = await response.json();

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CourierMisBillingRegister() {
  const navigate = useNavigate();

  const [batchId, setBatchId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [matching, setMatching] = useState(null);
  const [tariffs, setTariffs] = useState(null);
  const [invoices, setInvoices] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const id = params.get("batchId");

    if (id) {
      setBatchId(id);
      loadBatch(id);
    }
  }, []);

  async function loadBatch(id = batchId) {
    if (!id.trim()) {
      setError("Enter an MIS Batch ID.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [matchData, tariffData, invoiceData] =
        await Promise.all([
          request(
            `/courier-mis/${id}/matching-summary`
          ),
          request(
            `/courier-mis/${id}/tariff-summary`
          ),
          request(
            `/courier-mis/${id}/invoices`
          ),
        ]);

      setMatching(matchData);
      setTariffs(tariffData);
      setInvoices(invoiceData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const counts = matching?.counts || {};
  const totals = tariffs?.totals || {};

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            Courier MIS Billing Register
          </h1>
          <p className="text-sm text-slate-500">
            AWB reconciliation, tariff exceptions and
            client-wise draft invoices
          </p>
        </div>

        <button
          onClick={() => navigate("/")}
          className="rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          Back to Dashboard
        </button>
      </div>

      <div className="rounded-xl border bg-white p-5">
        <label className="mb-2 block text-sm font-medium">
          MIS Batch ID
        </label>

        <div className="flex flex-wrap gap-3">
          <input
            value={batchId}
            onChange={(event) =>
              setBatchId(event.target.value)
            }
            placeholder="Paste MIS Batch ID"
            className="min-w-0 flex-1 rounded-lg border px-4 py-2"
          />

          <button
            disabled={loading}
            onClick={() => loadBatch()}
            className="rounded-lg bg-blue-600 px-5 py-2 text-white disabled:opacity-50"
          >
            {loading ? "Loading..." : "View Billing"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {matching && tariffs && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Total AWBs", counts.total || 0],
              ["Matched AWBs", counts.matched || 0],
              ["Ready for Billing", totals.ready || 0],
              ["Needs Review", totals.needsReview || 0],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border bg-white p-5"
              >
                <p className="text-sm text-slate-500">
                  {label}
                </p>
                <p className="mt-2 text-3xl font-bold">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border bg-white p-5">
            <h2 className="text-lg font-semibold">
              AWB Matching Summary
            </h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                ["Unmatched", counts.unmatched],
                ["Courier Mismatch", counts.courierMismatch],
                ["Already Invoiced", counts.alreadyInvoiced],
                ["Cancelled", counts.cancelled],
                ["Ambiguous", counts.ambiguous],
                ["Pending", counts.pending],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg bg-slate-50 p-3"
                >
                  <p className="text-sm text-slate-500">
                    {label}
                  </p>
                  <p className="text-xl font-semibold">
                    {value || 0}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 text-lg font-semibold">
              Shipment Billing Details
            </h2>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="px-3 py-3">AWB Number</th>
                    <th className="px-3 py-3">Client</th>
                    <th className="px-3 py-3">Match</th>
                    <th className="px-3 py-3">Billing</th>
                    <th className="px-3 py-3 text-right">
                      Selling Amount
                    </th>
                    <th className="px-3 py-3">Errors</th>
                  </tr>
                </thead>

                <tbody>
                  {(tariffs.shipments || []).map(
                    (shipment) => (
                      <tr
                        key={shipment._id}
                        className="border-b"
                      >
                        <td className="px-3 py-3 font-medium">
                          {shipment.awbNumber}
                        </td>

                        <td className="px-3 py-3">
                          {shipment.client?.companyName || "-"}
                        </td>

                        <td className="px-3 py-3">
                          {shipment.matchStatus || "PENDING"}
                        </td>

                        <td className="px-3 py-3">
                          {shipment.billingStatus}
                        </td>

                        <td className="px-3 py-3 text-right">
                          {money(shipment.sellingTotal)}
                        </td>

                        <td className="px-3 py-3 text-red-600">
                          {(shipment.validationErrors || []).join(
                            "; "
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {invoices && (
        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">
            Generated Client-wise Invoices
          </h2>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="px-3 py-3">Invoice No.</th>
                  <th className="px-3 py-3">Client</th>
                  <th className="px-3 py-3">AWBs</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>

              <tbody>
                {(invoices.invoices || []).map(
                  (invoice) => (
                    <tr
                      key={invoice._id}
                      className="border-b"
                    >
                      <td className="px-3 py-3 font-medium">
                        {invoice.invoiceNumber}
                      </td>

                      <td className="px-3 py-3">
                        {invoice.client?.companyName || "-"}
                      </td>

                      <td className="px-3 py-3">
                        {invoice.bookingCount}
                      </td>

                      <td className="px-3 py-3">
                        {money(invoice.grandTotal)}
                      </td>

                      <td className="px-3 py-3">
                        {invoice.invoiceStatus} /{" "}
                        {invoice.generationStatus}
                      </td>

                      <td className="px-3 py-3">
                        <Link
                          to="/billing/credit-invoice-register"
                          className="font-medium text-blue-600 hover:underline"
                        >
                          Invoice Register
                        </Link>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>

            {invoices.invoices?.length === 0 && (
              <p className="p-4 text-slate-500">
                No draft invoices generated for this batch.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
