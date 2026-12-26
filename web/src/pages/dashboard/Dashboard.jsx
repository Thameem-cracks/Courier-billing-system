import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Barcode, FileSpreadsheet, IndianRupee, PackageCheck, PackagePlus, ReceiptText, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { hasPermission } from "../../config/permissions";
import api from "../../services/api";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const actions = [
  ["New walk-in booking", "/booking/walkin", PackagePlus, "BOOKING"],
  ["New credit booking", "/booking/credit", Users, "BOOKING"],
  ["Import bookings", "/booking/bulk", FileSpreadsheet, "BOOKING"],
  ["Upload courier MIS", "/mis/courier-upload", ReceiptText, "BILLING"],
];

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api.get("/dashboard", { signal: controller.signal })
      .then(({ data }) => setStats(data))
      .catch(() => { if (!controller.signal.aborted) setError("Dashboard totals are temporarily unavailable."); });
    return () => controller.abort();
  }, []);
  const cards = [
    ["Today’s bookings", stats && stats.walkInBookings + stats.creditBookings, PackageCheck,
      stats ? stats.walkInBookings + " walk-in · " + stats.creditBookings + " credit" : "Walk-in and credit"],
    ["Today’s walk-in collections", stats && money.format(stats.collected), IndianRupee, "Paid walk-in bookings"],
    ["Active credit clients", stats?.activeClients, Users, "Client master"],
    ["Available courier AWBs", stats?.availableAWBs, Barcode, "Courier register"],
  ];

  return <main className="space-y-7">
    <header className="rounded-2xl bg-slate-950 px-6 py-7 text-white sm:px-9">
      <h1 className="text-3xl font-semibold tracking-tight">Operations dashboard</h1>
      <p className="mt-2 text-sm text-slate-300">Bookings, collections and airwaybill stock. Daily totals use India Standard Time.</p>
    </header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">{error}</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, value, Icon, description]) => <section key={label} className="rounded-xl border border-slate-200 bg-white p-5">
        <Icon size={21} className="mb-4 text-blue-700" />
        <h2 className="text-sm font-medium text-slate-600">{label}</h2>
        <p className="my-1 text-3xl font-semibold text-slate-950">{value ?? "—"}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </section>)}
    </div>
    <nav aria-label="Quick actions" className="grid gap-3 sm:grid-cols-2">
      {actions.filter(([, , , permission]) => hasPermission(user?.role, permission))
        .map(([label, path, Icon]) => <Link key={path} to={path}
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 font-medium text-slate-800 hover:border-blue-300 hover:text-blue-700">
          <Icon size={19} className="text-blue-700" />{label}<ArrowUpRight className="ml-auto" size={17} />
        </Link>)}
    </nav>
  </main>;
}
