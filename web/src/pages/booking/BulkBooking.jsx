import { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import api from "../../services/api";

export default function BulkBooking() {
  const [kind, setKind] = useState("walkin");
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function download() {
    setError("");
    try {
      const { data } = await api.get("/bulk-bookings/" + kind + "/template", { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = Object.assign(document.createElement("a"), { href: url, download: "bulk-" + kind + ".csv" });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Unable to download the template.");
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setRows([]);
    setBusy(true);
    const body = new FormData();
    body.append("file", file);
    try {
      const { data } = await api.post("/bulk-bookings/" + kind, body);
      setRows(data.results);
    } catch (failure) {
      setError(failure.response?.data?.message || "Upload failed. Retry with the same import references.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Bulk booking</h1>
        <p className="mt-2 text-slate-600">Import up to 250 bookings from the first sheet of an Excel workbook or CSV.</p>
      </div>
      <form onSubmit={submit} className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-end gap-4">
          <label className="grid gap-2 font-medium">Booking type
            <select className="rounded-lg border border-slate-300 p-2" disabled={busy} value={kind}
              onChange={(event) => { setKind(event.target.value); setRows([]); setError(""); setFile(null); }}>
              <option value="walkin">Walk-in</option>
              <option value="credit">Credit client</option>
            </select>
          </label>
          <button type="button" onClick={download} className="flex items-center gap-2 rounded-lg border px-4 py-2 text-blue-700">
            <Download size={17} /> Download template
          </button>
        </div>
        <p className="text-sm text-slate-600">Use a unique import reference per shipment. Keep it unchanged when retrying. Leave the AWB blank for automatic allocation.
          {kind === "credit" && " Credit shipments use a saved receiver address and the client’s billing contact."}</p>
        <label className="grid gap-2 font-medium">Booking file
          <input key={kind} required type="file" accept=".xlsx,.csv" disabled={busy}
            onChange={(event) => setFile(event.target.files[0] || null)}
            className="w-full rounded-lg border border-dashed border-slate-400 p-4 text-sm" />
        </label>
        <button disabled={!file || busy} className="flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50">
          <FileSpreadsheet size={18} />{busy ? "Importing bookings…" : "Import bookings"}
        </button>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </form>
      {rows.length > 0 && <section className="overflow-x-auto rounded-2xl border bg-white p-5">
        <h2 className="mb-3 font-semibold" role="status">{rows.filter((row) => row.status === "CREATED").length} created · {rows.filter((row) => row.status === "EXISTS").length} already imported · {rows.filter((row) => row.status === "ERROR").length} errors</h2>
        <table className="w-full text-left text-sm">
          <thead><tr>{["Row", "Reference", "Status", "AWB or error"].map((title) => <th key={title} className="p-2">{title}</th>)}</tr></thead>
          <tbody>{rows.map((row) => <tr className="border-t" key={row.line}><td className="p-2">{row.line}</td><td>{row.reference}</td>
            <td className={row.status === "ERROR" ? "text-red-700" : "text-emerald-700"}>{row.status}</td><td>{row.awb || row.message}</td></tr>)}</tbody>
        </table>
      </section>}
    </main>
  );
}
