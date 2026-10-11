import { Construction } from "lucide-react";

export default function PlaceholderPage({
  title,
  description,
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {title}
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          {description || "This module will be implemented shortly."}
        </p>
      </div>

      <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="max-w-md px-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Construction size={30} />
          </div>

          <h2 className="mt-5 text-xl font-bold text-slate-800">
            {title}
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            The navigation is ready. We will build this
            module during its respective development phase.
          </p>
        </div>
      </div>
    </div>
  );
}