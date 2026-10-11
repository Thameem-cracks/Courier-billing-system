import {
  ArrowLeft,
  ShieldX,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

export default function Unauthorized() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[70vh] items-center justify-center">

      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">

        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-600">

          <ShieldX size={38} />

        </div>

        <h1 className="mt-6 text-3xl font-bold text-slate-900">
          Access Denied
        </h1>

        <p className="mt-3 leading-7 text-slate-500">
          Your account does not have permission to access
          this module.
        </p>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="mx-auto mt-7 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
        >
          <ArrowLeft size={18} />

          Back to Dashboard
        </button>

      </div>

    </div>
  );
}