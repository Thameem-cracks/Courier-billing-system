import { useEffect, useState } from "react";
import api from "../../services/api";

const misColumns = ["AWBNumber", "BookingDate", "OriginPincode", "DestinationPincode",
  "DestinationCity", "DestinationState", "ShipmentType", "ActualWeightGrams", "VolumetricWeightGrams",
  "ChargeableWeightGrams", "Quantity", "ShipmentStatus", "DeliveryDate", "CourierFreight",
  "CourierFuel", "CourierGST", "CourierNetAmount", "Remarks"];

export default function MisMapping() {
  const [couriers, setCouriers] = useState([]);
  const [code, setCode] = useState("");
  const [columns, setColumns] = useState({});
  const [sheet, setSheet] = useState("");
  const [message, setMessage] = useState("");
  const [loadedCode, setLoadedCode] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    api.get("/couriers").then(({ data }) => setCouriers((data.couriers || data.data || []).filter((item) => item.isActive)))
      .catch(() => setMessage("Could not load couriers."));
  }, []);
  useEffect(() => {
    if (!code) return;
    const controller = new AbortController();
    api.get("/courier-mis/mappings/" + encodeURIComponent(code), { signal: controller.signal })
      .then(({ data }) => { setColumns(data.columns); setSheet(data.sheet); setLoadedCode(code); })
      .catch(() => { if (!controller.signal.aborted) setMessage("Could not load the mapping."); });
    return () => controller.abort();
  }, [code]);
  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.put("/courier-mis/mappings/" + encodeURIComponent(code), { columns, sheet });
      setMessage("Mapping saved.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not save the mapping.");
    } finally { setSaving(false); }
  }
  return <main className="max-w-4xl space-y-5">
    <h1 className="text-3xl font-bold">Courier MIS mapping</h1>
    <p className="text-slate-600">Enter the exact column names used by the courier. Blank fields use the standard column names.</p>
    <label className="grid max-w-sm gap-2 font-medium">Courier
      <select className="rounded-lg border bg-white p-2" value={code} disabled={saving}
        onChange={(event) => { setCode(event.target.value); setLoadedCode(""); setMessage(""); }}>
        <option value="">Choose a courier</option>
        {couriers.map((courier) => <option key={courier._id} value={courier.courierCode}>{courier.courierName}</option>)}
      </select>
    </label>
    {code && loadedCode === code && <form onSubmit={save} className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2">
      <label className="grid gap-1 text-sm font-medium sm:col-span-2">Worksheet name
        <input className="rounded-lg border p-2" placeholder="First worksheet" maxLength={31} value={sheet}
          onChange={(event) => setSheet(event.target.value)} />
      </label>
      {misColumns.map((column) => <label key={column} className="grid gap-1 text-sm font-medium">{column}
        <input className="rounded-lg border p-2" placeholder={column} maxLength={120} value={columns[column] || ""}
          onChange={(event) => setColumns({ ...columns, [column]: event.target.value })} />
      </label>)}
      <button disabled={saving} className="justify-self-start rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Save mapping</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </main>;
}
