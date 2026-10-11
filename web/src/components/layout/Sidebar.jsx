
import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { hasPermission } from "../../config/permissions";

import {
  LayoutDashboard,
  PackagePlus,
  Building2,
  Barcode,
  ReceiptText,
  FileBarChart,
  Settings,
  Truck,
  Users,
  ChevronDown,
  Package,
  X,
} from "lucide-react";

// =====================================================
// SIDEBAR MENU CONFIGURATION
// =====================================================

const menuItems = [
  {
    name: "Dashboard",
    icon: LayoutDashboard,
    path: "/",
    permission: "DASHBOARD",
  },

  {
    name: "Booking",
    icon: PackagePlus,
    permission: "BOOKING",
    children: [
      {
        name: "Walk-in Booking",
        path: "/booking/walkin",
      },
      {
        name: "Booking Register",
        path: "/booking/register",
      },
      {
        name: "Credit Booking",
        path: "/booking/credit",
      },
      {
  name: "Credit Booking Register",
  path: "/booking/credit-register",
},
      
      {
        name: "Bulk Booking",
        path: "/booking/bulk",
      },
    ],
  },

  {
    name: "Masters",
    icon: Building2,
    permission: "MASTERS",
    children: [
      {
        name: "Courier Master",
        path: "/masters/couriers",
      },
      {
        name: "Walk-in Tariff",
        path: "/masters/walk-in-tariff",
      },
      {
        name: "Tariff Calculator",
        path: "/tariff-calculator",
      },
      {
        name: "Customer Master",
        path: "/masters/customers",
      },

      // FIXED: Changed label to name
      {
        name: "Credit Client Master",
        path: "/credit-clients",
      },

      {
        name: "Client Tariff",
        path: "/masters/client-tariff",
      },
      {
  name: "Credit Tariff Calculator",
  path: "/credit-tariff-calculator",
},
      {
        name: "MIS Mapping",
        path: "/masters/mis-mapping",
      },
    ],
  },

  {
    name: "AWB Management",
    icon: Barcode,
    permission: "AWB",
    children: [
      {
        name: "Courier AWB Register",
        path: "/awb/courier-register",
      },
      {
        name: "Client AWB Register",
        path: "/awb/client-register",
      },
      
      {
        name: "Available AWBs",
        path: "/awb/available",
      },
      {
        name: "Used AWBs",
        path: "/awb/used",
      },
    ],
  },

  {
    name: "Billing",
    icon: ReceiptText,
    permission: "BILLING",
    children: [
      {
  name: "Courier MIS Upload",
  path: "/mis/courier-upload",
},
{
  name: "MIS Billing Register",
  path: "/mis/billing-register",
},
      {
        name: "MIS Reconciliation",
        path: "/billing/reconciliation",
      },
      {
        name: "Generate Invoice",
        path: "/billing/generate-invoice",
      },
      {
  name: "Generate Credit Invoice",
  path: "/billing/credit-invoice/generate",
},
{
  name: "Credit Invoice Register",
  path: "/billing/credit-invoices",
},
{
  name: "Credit Ageing Report",
  path: "/billing/credit-ageing",
},
{
  name: "Credit Client Ledger",
  path: "/billing/credit-client-ledger",
},
      {
        name: "Invoice Register",
        path: "/billing/invoices",
      },
      {
        name: "Payments",
        path: "/billing/payments",
      },
      {
  name: "Credit Payment Collection",
  path: "/billing/credit-payment",
},
{
  name: "Credit Outstanding Report",
  path: "/billing/credit-outstandings",
},
{
  name: "Credit Payment Register",
  path: "/billing/credit-payments",
},
    ],
  },

  {
    name: "Reports",
    icon: FileBarChart,
    permission: "REPORTS",
    children: [
      {
        name: "Booking Report",
        path: "/reports/bookings",
      },
      {
        name: "Courier Report",
        path: "/reports/couriers",
      },
      {
        name: "Client Report",
        path: "/reports/clients",
      },
      {
        name: "AWB Report",
        path: "/reports/awb",
      },
      {
        name: "Revenue Report",
        path: "/reports/revenue",
      },
      {
        name: "Outstanding Report",
        path: "/reports/outstanding",
      },
    ],
  },

  {
    name: "Administration",
    icon: Users,
    permission: "ADMINISTRATION",
    children: [
      {
        name: "User Approval",
        path: "/admin/user-approval",
      },
      {
        name: "User Management",
        path: "/admin/users",
      },
      {
        name: "Roles & Permissions",
        path: "/admin/roles",
      },
    ],
  },

  {
    name: "Settings",
    icon: Settings,
    path: "/settings",
    permission: "SETTINGS",
  },
];

// =====================================================
// SIDEBAR COMPONENT
// =====================================================

export default function Sidebar({ open, onClose }) {
  const location = useLocation();
  const { user } = useAuth();

  // null = automatically expand the parent of active route
  const [expandedMenu, setExpandedMenu] = useState(null);

  // =====================================================
  // CHECK ACTIVE CHILD
  // =====================================================

  const isChildActive = (children = []) =>
    children.some(
      (child) =>
        location.pathname === child.path ||
        location.pathname.startsWith(child.path + "/")
    );

  // =====================================================
  // ROLE BASED MENU FILTER
  // =====================================================

  const visibleMenus = menuItems.filter((item) =>
    hasPermission(user?.role, item.permission)
  );

  // =====================================================
  // FIND ACTIVE PARENT
  // =====================================================

  const activeParent =
    visibleMenus.find(
      (item) =>
        item.children && isChildActive(item.children)
    )?.name || "";

  // =====================================================
  // TOGGLE EXPANDABLE MENU
  // =====================================================

  const toggleMenu = (name) => {
    const currentlyExpanded =
      expandedMenu === null
        ? activeParent
        : expandedMenu;

    setExpandedMenu(
      currentlyExpanded === name ? "" : name
    );
  };

  // =====================================================
  // NAVIGATION HANDLER
  // =====================================================

  const handleNavigation = () => {
    setExpandedMenu(null);

    if (typeof onClose === "function") {
      onClose();
    }
  };

  // =====================================================
  // SIDEBAR UI
  // =====================================================

  return (
    <>
      {/* MOBILE OVERLAY */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={handleNavigation}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`
          fixed left-0 top-0 z-40
          flex h-screen w-72 flex-col
          bg-slate-950 text-white shadow-xl
          transition-transform duration-300
          lg:translate-x-0
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* HEADER */}
        <div className="flex h-20 items-center justify-between border-b border-slate-800 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
              <Truck size={24} />
            </div>

            <div>
              <h1 className="text-lg font-bold">
                Courier Billing
              </h1>

              <p className="text-xs text-slate-400">
                Management System
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNavigation}
            aria-label="Close sidebar"
            className="rounded-lg p-2 hover:bg-slate-800 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* NAVIGATION */}
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <nav className="space-y-1">
            {visibleMenus.map((item) => {
              const Icon = item.icon;

              // ==========================================
              // SINGLE MENU ITEM
              // ==========================================

              if (!item.children) {
                return (
                  <NavLink
                    key={item.name}
                    to={item.path}
                    end={item.path === "/"}
                    onClick={handleNavigation}
                    className={({ isActive }) => `
                      flex items-center gap-3 rounded-xl
                      px-4 py-3 text-sm font-medium transition
                      ${
                        isActive
                          ? "bg-blue-600 text-white"
                          : "text-slate-300 hover:bg-slate-900 hover:text-white"
                      }
                    `}
                  >
                    <Icon size={19} />

                    <span>{item.name}</span>
                  </NavLink>
                );
              }

              // ==========================================
              // MENU WITH CHILDREN
              // ==========================================

              const childActive = isChildActive(
                item.children
              );

              const expanded =
                expandedMenu === null
                  ? childActive
                  : expandedMenu === item.name;

              return (
                <div key={item.name}>
                  {/* PARENT MENU */}
                  <button
                    type="button"
                    onClick={() => toggleMenu(item.name)}
                    aria-expanded={expanded}
                    className={`
                      flex w-full items-center
                      justify-between rounded-xl
                      px-4 py-3 text-left transition
                      ${
                        childActive
                          ? "bg-slate-900 text-white"
                          : "text-slate-300 hover:bg-slate-900 hover:text-white"
                      }
                    `}
                  >
                    <div className="flex items-center gap-3">
                      <Icon size={19} />

                      <span className="text-sm font-medium">
                        {item.name}
                      </span>
                    </div>

                    <ChevronDown
                      size={16}
                      className={`
                        transition-transform duration-200
                        ${expanded ? "rotate-180" : ""}
                      `}
                    />
                  </button>

                  {/* SUBMENU */}
                  {expanded && (
                    <div className="ml-11 mt-1 space-y-1">
                      {item.children.map((child) => (
                        <NavLink
                          key={child.path}
                          to={child.path}
                          onClick={handleNavigation}
                          className={({ isActive }) => `
                            block rounded-lg px-3 py-2
                            text-sm transition
                            ${
                              isActive
                                ? "bg-blue-600/20 font-semibold text-blue-300"
                                : "text-slate-400 hover:bg-slate-900 hover:text-white"
                            }
                          `}
                        >
                          {child.name}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* FOOTER */}
        <div className="border-t border-slate-800 p-4">
          <div className="rounded-xl bg-slate-900 p-4">
            <p className="text-sm font-semibold">
              Courier Billing System
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Version 1.0
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
