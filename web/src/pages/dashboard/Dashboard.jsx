import { useEffect, useState } from "react";
import api from "../../services/api";

import {
  PackageCheck,
  IndianRupee,
  Users,
  Barcode,
  TrendingUp,
  PackagePlus,
  FileSpreadsheet,
  ReceiptText,
} from "lucide-react";

const stats = [
  {
    title: "Today's Bookings",
    value: "0",
    subtitle: "Walk-in + Credit",
    icon: PackageCheck,
  },
  {
    title: "Today's Revenue",
    value: "₹0.00",
    subtitle: "Total collection",
    icon: IndianRupee,
  },
  {
    title: "Credit Clients",
    value: "0",
    subtitle: "Active clients",
    icon: Users,
  },
  {
    title: "Available AWBs",
    value: "0",
    subtitle: "Across all couriers",
    icon: Barcode,
  },
];

const quickActions = [
  {
    title: "New Walk-in Booking",
    description: "Create a new customer booking",
    icon: PackagePlus,
  },
  {
    title: "Credit Booking",
    description: "Create booking for credit client",
    icon: Users,
  },
  {
    title: "Bulk Booking",
    description: "Upload booking Excel file",
    icon: FileSpreadsheet,
  },
  {
    title: "Generate Invoice",
    description: "Create monthly client invoice",
    icon: ReceiptText,
  },
];

export default function Dashboard() {
  const [systemStatus, setSystemStatus] = useState({
  loading: true,
  server: "CHECKING",
  database: "CHECKING",
});

useEffect(() => {
  const checkSystemHealth = async () => {
    try {
      const response = await api.get("/health");

      setSystemStatus({
        loading: false,
        server:
          response.data?.server?.status ||
          "ONLINE",
        database:
          response.data?.database?.status ||
          "UNKNOWN",
      });
    } catch (error) {
      setSystemStatus({
        loading: false,
        server: "OFFLINE",
        database: "UNKNOWN",
      });
    }
  };

  checkSystemHealth();
}, []);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">

  <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm shadow-sm">

    <span
      className={`h-2.5 w-2.5 rounded-full ${
        systemStatus.server === "ONLINE"
          ? "bg-green-500"
          : systemStatus.server === "CHECKING"
          ? "bg-amber-500"
          : "bg-red-500"
      }`}
    />

    <span className="font-medium text-slate-700">
      API: {systemStatus.server}
    </span>

  </div>

  <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm shadow-sm">

    <span
      className={`h-2.5 w-2.5 rounded-full ${
        systemStatus.database === "CONNECTED"
          ? "bg-green-500"
          : systemStatus.database === "CHECKING"
          ? "bg-amber-500"
          : "bg-red-500"
      }`}
    />

    <span className="font-medium text-slate-700">
      MongoDB: {systemStatus.database}
    </span>

  </div>

</div>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Dashboard
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Overview of courier bookings, billing and AWB
          inventory.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {item.title}
                  </p>

                  <p className="mt-3 text-3xl font-bold text-slate-900">
                    {item.value}
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                  <Icon size={23} />
                </div>
              </div>

              <p className="mt-4 text-xs text-slate-400">
                {item.subtitle}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Booking Overview
                </h2>

                <p className="text-sm text-slate-500">
                  Current booking performance
                </p>
              </div>

              <TrendingUp className="text-blue-600" />
            </div>

            <div className="mt-8 flex min-h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
              <div className="text-center">
                <TrendingUp
                  size={40}
                  className="mx-auto text-slate-300"
                />

                <p className="mt-3 font-medium text-slate-500">
                  Booking analytics will appear here
                </p>

                <p className="mt-1 text-sm text-slate-400">
                  Data will populate after bookings begin.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              AWB Stock
            </h2>

            <p className="text-sm text-slate-500">
              Courier airwaybill availability
            </p>

            <div className="mt-6 flex min-h-64 items-center justify-center rounded-xl bg-slate-50">
              <div className="text-center">
                <Barcode
                  size={42}
                  className="mx-auto text-slate-300"
                />

                <p className="mt-3 text-sm font-medium text-slate-500">
                  No AWB registered
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold text-slate-900">
          Quick Actions
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;

            return (
              <button
                key={action.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon size={22} />
                </div>

                <p className="font-semibold text-slate-800">
                  {action.title}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {action.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}