import api from "../../services/api";

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  RefreshCw,
} from "lucide-react";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const WORKFLOW_STEPS = [
  { key: "import", label: "Import MIS Excel" },
  { key: "matching", label: "Match Registered AWBs" },
  { key: "tariff", label: "Calculate Client Tariffs" },
  { key: "invoice", label: "Generate Draft Invoices" },
];

function getHeaders() {
  const token = localStorage.getItem("token");

  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
}

async function parseResponse(response) {
  const contentType =
    response.headers.get("content-type") || "";

  let data;

  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const message = await response.text();

    throw new Error(
      message?.slice(0, 200) ||
        `Server error: ${response.status}`
    );
  }

  if (!response.ok || data.success === false) {
    const error = new Error(
      data.message || `Request failed (${response.status})`
    );

    error.details = data;
    throw error;
  }

  return data;
}

function StatCard({ label, value, color = "slate" }) {
  const styles = {
    slate: "bg-slate-50 text-slate-900",
    green: "bg-green-50 text-green-800",
    red: "bg-red-50 text-red-800",
    blue: "bg-blue-50 text-blue-800",
  };

  return (
    <div className={`rounded-xl p-4 ${styles[color]}`}>
      <p className="text-sm opacity-80">{label}</p>
      <p className="mt-2 text-2xl font-bold">
        {value ?? 0}
      </p>
    </div>
  );
}

export default function CourierMisUpload() {
  const navigate = useNavigate();

  const [couriers, setCouriers] = useState([]);
  const [courierCode, setCourierCode] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api.get("/couriers", { signal: controller.signal }).then(({ data }) =>
      setCouriers((data.couriers || data.data || []).filter((courier) => courier.isActive)))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  const [workflowStep, setWorkflowStep] = useState("");
  const [workflowError, setWorkflowError] = useState("");
  const [processedBatchId, setProcessedBatchId] = useState("");

  const [workflowResults, setWorkflowResults] = useState({
    matching: null,
    tariff: null,
    invoice: null,
  });

  const [completedSteps, setCompletedSteps] = useState([]);

  const [autoBilling, setAutoBilling] = useState(true);

  const isBusy = loading || downloading;

  const invalidRows =
    preview?.preview?.filter(
      (row) => row.errors?.length > 0
    ) || [];

  function resetFileState() {
    setPreview(null);
    setResult(null);
    setError("");
    setWorkflowStep("");
    setWorkflowError("");
    setProcessedBatchId("");
    setCompletedSteps([]);

    setWorkflowResults({
      matching: null,
      tariff: null,
      invoice: null,
    });
  }

  function markCompleted(step) {
    setCompletedSteps((previous) =>
      previous.includes(step)
        ? previous
        : [...previous, step]
    );
  }

  async function downloadTemplate() {
    try {
      setDownloading(true);
      setError("");

      const response = await fetch(
        `${API}/api/courier-mis/template`,
        {
          headers: getHeaders(),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Unable to download Courier MIS template."
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = "Courier_MIS_Template.xlsx";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }

  async function postWorkflow(batchId, endpoint) {
    const response = await fetch(
      `${API}/api/courier-mis/${batchId}/${endpoint}`,
      {
        method: "POST",
        headers: getHeaders(),
      }
    );

    return parseResponse(response);
  }

  async function runAutomaticBilling(batchId) {
    setProcessedBatchId(batchId);
    setWorkflowError("");

    try {
      // STEP 1: MATCH AWBs
      setWorkflowStep("matching");

      const matching = await postWorkflow(
        batchId,
        "match-awbs"
      );

      setWorkflowResults((previous) => ({
        ...previous,
        matching,
      }));

      markCompleted("matching");

      // STEP 2: CALCULATE TARIFFS
      setWorkflowStep("tariff");

      const tariff = await postWorkflow(
        batchId,
        "calculate-tariffs"
      );

      setWorkflowResults((previous) => ({
        ...previous,
        tariff,
      }));

      markCompleted("tariff");

      // STEP 3: GENERATE DRAFT INVOICES
      const readyCount = Number(
        tariff.counts?.ready || 0
      );

      if (readyCount > 0) {
        setWorkflowStep("invoice");

        const invoice = await postWorkflow(
          batchId,
          "generate-drafts"
        );

        setWorkflowResults((previous) => ({
          ...previous,
          invoice,
        }));

        markCompleted("invoice");
      }

      setWorkflowStep("completed");

      return true;
    } catch (err) {
      setWorkflowStep("failed");
      setWorkflowError(err.message);

      return false;
    }
  }

  async function sendFile(endpoint) {
    if (!file) {
      setError("Please select an MIS file.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size cannot exceed 10 MB.");
      return;
    }

    setLoading(true);
    setError("");

    if (endpoint === "import") {
      setResult(null);
      setWorkflowError("");
      setWorkflowStep("import");
      setCompletedSteps([]);
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (courierCode) formData.append("courierCode", courierCode);
      if (endpoint === "import" && autoBilling) formData.append("autoBilling", "true");

      const response = await fetch(
        `${API}/api/courier-mis/${endpoint}`,
        {
          method: "POST",
          headers: getHeaders(),
          body: formData,
        }
      );

      const data = await parseResponse(response);

      if (endpoint === "preview") {
        setPreview(data);
        return;
      }

      setResult(data);
      markCompleted("import");

      const batchId =
        data.batchId ||
        data.batch?._id ||
        data.batch?.id;

      if (!batchId) {
        setWorkflowStep("failed");
        setWorkflowError(
          "MIS import succeeded, but the API did not return a Batch ID."
        );
        return;
      }

      setProcessedBatchId(batchId);

      if (autoBilling && data.workflow) {
        setWorkflowResults(data.workflow);
        for (const step of ["matching", "tariff", "invoice"]) {
          if (data.workflow[step]?.success) markCompleted(step);
        }
        setWorkflowError(data.workflowError || "");
        setWorkflowStep(data.workflowError ? "failed" : "completed");
      } else if (autoBilling && !data.importedRows) {
        setWorkflowStep("completed");
      } else if (autoBilling) {
        await runAutomaticBilling(batchId);
      } else {
        setWorkflowStep("imported");
      }
    } catch (err) {
      setError(err.message);

      if (err.details?.errors?.length) {
        setPreview({
          totalRows: err.details.totalRows || 0,
          validRows: err.details.validRows || 0,
          errorRows: err.details.errors.length,
          preview: err.details.errors.map((item) => ({
            rowNumber: item.rowNumber,
            awbNumber: item.awbNumber,
            errors: [item.message || "Invalid row"],
          })),
        });
      }

      if (endpoint === "import") {
        setWorkflowStep("failed");
      }
    } finally {
      setLoading(false);
    }
  }

  function getStepStatus(stepKey) {
    if (completedSteps.includes(stepKey)) {
      return "completed";
    }

    if (workflowStep === stepKey) {
      return "processing";
    }

    return "pending";
  }

  function WorkflowRow({ step }) {
    const status = getStepStatus(step.key);

    return (
      <div className="flex items-center gap-3 rounded-lg border p-3">
        {status === "completed" ? (
          <CheckCircle2
            size={22}
            className="text-green-600"
          />
        ) : status === "processing" ? (
          <Loader2
            size={22}
            className="animate-spin text-blue-600"
          />
        ) : (
          <div className="h-5 w-5 rounded-full border-2 border-slate-300" />
        )}

        <div className="flex-1">
          <p className="font-medium">{step.label}</p>
          <p className="text-xs text-slate-500">
            {status === "completed"
              ? "Completed"
              : status === "processing"
                ? "Processing..."
                : "Pending"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* HEADER */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5">
        <div>
          <h1 className="text-2xl font-bold">
            Courier MIS Upload
          </h1>

          <p className="text-sm text-slate-500">
            Import, reconcile and generate client-wise
            draft invoices
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-white"
        >
          <ArrowLeft size={17} />
          Dashboard
        </button>
      </header>

      {/* DOWNLOAD TEMPLATE */}
      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 text-lg font-semibold">
          Step 1 — Download Template
        </h2>

        <p className="mb-4 text-sm text-slate-500">
          Share this standard Excel template with your
          courier companies.
        </p>

        <button
          type="button"
          onClick={downloadTemplate}
          disabled={isBusy}
          className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-white disabled:opacity-50"
        >
          {downloading ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Download size={18} />
          )}

          Download MIS Excel Template
        </button>
      </section>

      {/* FILE UPLOAD */}
      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 text-lg font-semibold">
          Step 2 — Upload Completed MIS
        </h2>

        <label className="mb-4 grid max-w-md gap-2 text-sm font-medium">File format
          <select className="rounded-lg border bg-white p-2" value={courierCode} disabled={isBusy}
            onChange={(event) => { setCourierCode(event.target.value); resetFileState(); }}>
            <option value="">Standard CourierMIS template</option>
            {couriers.map((courier) => <option key={courier._id} value={courier.courierCode}>{courier.courierName} mapping</option>)}
          </select>
        </label>
        <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-8 text-center hover:bg-slate-50">
          <FileSpreadsheet
            size={36}
            className="text-blue-600"
          />

          <span className="font-medium">
            {file?.name || "Select Excel / CSV file"}
          </span>

          <span className="text-xs text-slate-500">
            XLSX, XLS or CSV — Maximum 10 MB
          </span>

          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            disabled={isBusy}
            className="hidden"
            onChange={(event) => {
              const selected =
                event.target.files?.[0] || null;

              setFile(selected);
              resetFileState();
            }}
          />
        </label>

        <div className="mt-4 rounded-lg bg-slate-50 p-4">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={autoBilling}
              disabled={isBusy}
              onChange={(event) =>
                setAutoBilling(event.target.checked)
              }
              className="h-4 w-4 accent-indigo-600"
            />

            <span className="text-sm font-medium">
              Automatically match AWBs, calculate tariffs
              and generate draft invoices after import
            </span>
          </label>

          <p className="mt-2 text-xs text-amber-700">
            Enable this only for a verified test batch.
            This operation allocates bookings to invoices
            and should not be interrupted.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => sendFile("preview")}
            disabled={!file || isBusy || Boolean(result)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-white disabled:opacity-50"
          >
            {loading ? (
              <Loader2
                size={17}
                className="animate-spin"
              />
            ) : (
              <FileSpreadsheet size={17} />
            )}

            Validate & Preview
          </button>

          <button
            type="button"
            onClick={() => sendFile("import")}
            disabled={
              !file ||
              isBusy ||
              Boolean(result) ||
              !preview ||
              Number(preview.errorRows || 0) > 0
            }
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-white disabled:opacity-50"
          >
            <Upload size={17} />
            {loading ? "Processing..." : "Import MIS"}
          </button>
        </div>
      </section>

      {/* ERROR */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 p-4 text-red-700">
          <AlertTriangle
            size={20}
            className="shrink-0"
          />
          <p>{error}</p>
        </div>
      )}

      {/* VALIDATION */}
      {preview && (
        <section className="rounded-xl border bg-white p-5">
          <h2 className="text-lg font-semibold">
            Step 3 — Validation Results
          </h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Total Rows"
              value={preview.totalRows}
              color="blue"
            />

            <StatCard
              label="Valid Rows"
              value={preview.validRows}
              color="green"
            />

            <StatCard
              label="Error Rows"
              value={preview.errorRows}
              color="red"
            />
          </div>

          {invalidRows.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="px-3 py-3">Row</th>
                    <th className="px-3 py-3">AWB</th>
                    <th className="px-3 py-3">Error</th>
                  </tr>
                </thead>

                <tbody>
                  {invalidRows.map((row, index) => (
                    <tr
                      key={index}
                      className="border-b"
                    >
                      <td className="px-3 py-3">
                        {row.rowNumber}
                      </td>

                      <td className="px-3 py-3">
                        {row.awbNumber}
                      </td>

                      <td className="px-3 py-3 text-red-700">
                        {(row.errors || []).join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {Number(preview.errorRows || 0) === 0 && (
            <p className="mt-4 flex items-center gap-2 text-sm font-medium text-green-700">
              <CheckCircle2 size={18} />
              Validation passed. Ready for import.
            </p>
          )}
        </section>
      )}

      {/* IMPORT RESULT */}
      {result && (
        <section className="rounded-xl border border-green-200 bg-green-50 p-5">
          <div className="flex items-center gap-2 text-green-700">
            <CheckCircle2 size={22} />

            <h2 className="font-bold">
              MIS Import Completed
            </h2>
          </div>

          <p className="mt-2">{result.message}</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Imported Rows"
              value={result.importedRows}
              color="green"
            />

            <StatCard
              label="Duplicate Rows"
              value={result.duplicateRows}
            />

            <StatCard
              label="Batch Status"
              value={result.billingStatus || "Imported"}
              color="blue"
            />
          </div>

          {processedBatchId && (
            <p className="mt-3 break-all text-xs text-slate-600">
              Batch ID: {processedBatchId}
            </p>
          )}
        </section>
      )}

      {/* AUTOMATIC WORKFLOW */}
      {processedBatchId && (
        <section className="rounded-xl border bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              Step 4 — Automatic Billing Workflow
            </h2>

            {workflowStep === "completed" && (
              <CheckCircle2
                size={24}
                className="text-green-600"
              />
            )}
          </div>

          <div className="mt-4 space-y-3">
            {WORKFLOW_STEPS.map((step) => (
              <WorkflowRow
                key={step.key}
                step={step}
              />
            ))}
          </div>

          {workflowStep === "completed" && (
            <div className="mt-4 rounded-lg bg-green-50 p-4 text-green-800">
              <p className="font-semibold">
                Billing workflow completed.
              </p>
              <p className="mt-1 text-sm">
                Review any shipment exceptions and
                verify the generated draft invoices.
              </p>
            </div>
          )}

          {workflowStep === "imported" && (
            <div className="mt-4 rounded-lg bg-blue-50 p-4 text-blue-800">
              MIS imported successfully. Automatic
              billing was disabled.
            </div>
          )}

          {workflowStep === "failed" && (
            <div className="mt-4 rounded-lg bg-red-50 p-4 text-red-700">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle size={18} />
                Billing workflow stopped
              </div>

              <p className="mt-2 text-sm">
                {workflowError ||
                  "An error occurred during processing."}
              </p>

              <p className="mt-2 text-xs">
                Check the batch and invoice allocations
                before retrying. Do not re-upload the
                same file to force a retry.
              </p>
            </div>
          )}

          {workflowResults.matching && (
            <div className="mt-5">
              <h3 className="font-semibold">
                AWB Matching Summary
              </h3>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <StatCard
                  label="Matched"
                  value={
                    workflowResults.matching.counts
                      ?.matched
                  }
                  color="green"
                />

                <StatCard
                  label="Unmatched"
                  value={
                    workflowResults.matching.counts
                      ?.unmatched
                  }
                  color="red"
                />

                <StatCard
                  label="Courier Mismatch"
                  value={
                    workflowResults.matching.counts
                      ?.courierMismatch
                  }
                />
              </div>
            </div>
          )}

          {workflowResults.tariff && (
            <div className="mt-5">
              <h3 className="font-semibold">
                Tariff Calculation Summary
              </h3>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <StatCard
                  label="Ready for Billing"
                  value={
                    workflowResults.tariff.counts
                      ?.ready
                  }
                  color="green"
                />

                <StatCard
                  label="Needs Review"
                  value={
                    workflowResults.tariff.counts
                      ?.needsReview
                  }
                  color="red"
                />
              </div>
            </div>
          )}

          {workflowResults.invoice && (
            <div className="mt-5 rounded-lg bg-indigo-50 p-4">
              <h3 className="font-semibold text-indigo-900">
                Draft Invoice Generation
              </h3>

              <p className="mt-2 text-sm">
                Invoices generated:{" "}
                <strong>
                  {workflowResults.invoice
                    .generatedCount || 0}
                </strong>
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              navigate(
                `/mis/billing-register?batchId=${encodeURIComponent(
                  processedBatchId
                )}`
              )
            }
            className="mt-5 flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-white"
          >
            View MIS Billing Register
            <ArrowRight size={18} />
          </button>
        </section>
      )}

      {/* FOOTER */}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => {
            setFile(null);
            resetFileState();
          }}
          className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-slate-700 disabled:opacity-50"
        >
          <RefreshCw size={17} />
          New MIS Upload
        </button>

        <button
          type="button"
          onClick={() => navigate("/mis/billing-register")}
          className="rounded-lg border bg-white px-4 py-2.5 text-slate-700"
        >
          MIS Billing Register
        </button>
      </div>
    </div>
  );
}
