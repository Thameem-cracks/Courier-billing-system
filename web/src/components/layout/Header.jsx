import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  User,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import toast from "react-hot-toast";

import { useAuth } from "../../context/AuthContext";

export default function Header({
  onMenuClick,
}) {
  const navigate = useNavigate();

  const {
    user,
    logout,
  } = useAuth();

  // ============================================
  // LOGOUT
  // ============================================

  const handleLogout = () => {
    logout();

    toast.success(
      "Logged out successfully."
    );

    navigate("/login", {
      replace: true,
    });
  };

  // ============================================
  // ROLE DISPLAY
  // ============================================

  const displayRole =
    user?.role
      ?.replaceAll("_", " ")
      ?.toLowerCase()
      ?.replace(/\b\w/g, (letter) =>
        letter.toUpperCase()
      ) || "";

  return (
    <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">

      {/* ====================================== */}
      {/* LEFT */}
      {/* ====================================== */}

      <div className="flex items-center gap-4">

        {/* Mobile Menu */}

        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 lg:hidden"
          aria-label="Open menu"
        >
          <Menu size={21} />
        </button>

        {/* Application Title */}

        <div>
          <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
            Courier Billing System
          </h2>

          <p className="hidden text-sm text-slate-500 sm:block">
            Booking • Billing • AWB • Client Management
          </p>
        </div>

      </div>

      {/* ====================================== */}
      {/* RIGHT */}
      {/* ====================================== */}

      <div className="flex items-center gap-2 sm:gap-3">

        {/* Search */}

        <div className="hidden items-center rounded-xl border border-slate-200 bg-slate-50 px-3 xl:flex">

          <Search
            size={18}
            className="shrink-0 text-slate-400"
          />

          <input
            type="text"
            placeholder="Search..."
            className="w-44 bg-transparent px-3 py-2.5 text-sm text-slate-700 outline-none"
          />

        </div>

        {/* Notification */}

        <button
          type="button"
          className="relative rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50"
          title="Notifications"
        >
          <Bell size={20} />

          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
        </button>

        {/* ====================================== */}
        {/* USER */}
        {/* ====================================== */}

        <button
          type="button"
          className="flex items-center gap-3 rounded-xl border border-slate-200 px-2 py-2 transition hover:bg-slate-50 sm:px-3"
          title={user?.email || "User Profile"}
        >

          {/* Avatar */}

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">

            <User size={19} />

          </div>

          {/* User Information */}

          <div className="hidden max-w-40 text-left md:block">

            <p className="truncate text-sm font-semibold text-slate-800">
              {user?.name || "User"}
            </p>

            <p className="truncate text-xs text-slate-500">
              {displayRole}
            </p>

          </div>

          <ChevronDown
            size={16}
            className="hidden shrink-0 text-slate-400 md:block"
          />

        </button>

        {/* Logout */}

        <button
          type="button"
          onClick={handleLogout}
          className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          title="Logout"
          aria-label="Logout"
        >
          <LogOut size={20} />
        </button>

      </div>

    </header>
  );
}