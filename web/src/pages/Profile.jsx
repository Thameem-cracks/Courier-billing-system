import { useAuth } from "../context/AuthContext";

export default function Profile() {
  const { user } = useAuth();
  const details = [["Name", user?.name], ["Email", user?.email], ["Mobile", user?.mobile],
    ["Role", user?.role?.replaceAll("_", " ")], ["Approval", user?.approvalStatus]];
  return <main className="max-w-xl space-y-5">
    <h1 className="text-3xl font-bold text-slate-900">My profile</h1>
    <dl className="divide-y rounded-xl border bg-white px-5">
      {details.map(([label, value]) => <div className="grid gap-1 py-4 sm:grid-cols-3" key={label}>
        <dt className="text-slate-600">{label}</dt><dd className="font-semibold sm:col-span-2">{value || "—"}</dd>
      </div>)}
    </dl>
  </main>;
}
