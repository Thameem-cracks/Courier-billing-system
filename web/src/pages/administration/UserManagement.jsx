import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  UserCog,
  Users,
  XCircle,
} from "lucide-react";

import toast from "react-hot-toast";

import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const ROLE_OPTIONS = [
  {
    value: "ADMIN",
    label: "Admin",
  },
  {
    value: "MANAGER",
    label: "Manager",
  },
  {
    value: "BOOKING_USER",
    label: "Booking User",
  },
  {
    value: "BILLING_USER",
    label: "Billing User",
  },
];

const FILTER_ROLES = [
  {
    value: "ALL",
    label: "All Roles",
  },
  {
    value: "SUPER_ADMIN",
    label: "Super Admin",
  },
  ...ROLE_OPTIONS,
];

export default function UserManagement() {
  const { user: loggedInUser } = useAuth();

  const [users, setUsers] = useState([]);

  const [loading, setLoading] =
    useState(true);

  const [processingId, setProcessingId] =
    useState(null);

  const [search, setSearch] =
    useState("");

  const [roleFilter, setRoleFilter] =
    useState("ALL");

  const [statusFilter, setStatusFilter] =
    useState("ALL");

  const [selectedRoles, setSelectedRoles] =
    useState({});

  // =====================================================
  // LOAD USERS
  // =====================================================

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);

      const params = {};

      if (search.trim()) {
        params.search = search.trim();
      }

      if (roleFilter !== "ALL") {
        params.role = roleFilter;
      }

      if (statusFilter !== "ALL") {
        params.status = statusFilter;
      }

      const response = await api.get(
        "/admin/users",
        {
          params,
        }
      );

      const userList =
        response.data.users || [];

      setUsers(userList);

      const roles = {};

      userList.forEach((user) => {
        roles[user._id] = user.role;
      });

      setSelectedRoles(roles);
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to load users.";

      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [
    search,
    roleFilter,
    statusFilter,
  ]);

  // =====================================================
  // INITIAL / FILTER LOAD
  // =====================================================

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers();
    }, 350);

    return () => clearTimeout(timer);
  }, [loadUsers]);

  // =====================================================
  // ROLE SELECT
  // =====================================================

  const handleRoleSelect = (
    userId,
    role
  ) => {
    setSelectedRoles((current) => ({
      ...current,
      [userId]: role,
    }));
  };

  // =====================================================
  // UPDATE ROLE
  // =====================================================

  const handleUpdateRole = async (
    user
  ) => {
    const newRole =
      selectedRoles[user._id];

    if (!newRole) {
      toast.error(
        "Please select a role."
      );
      return;
    }

    if (newRole === user.role) {
      toast(
        "No role change detected."
      );
      return;
    }

    const readableRole =
      newRole.replaceAll("_", " ");

    const confirmed =
      window.confirm(
        `Change ${user.name}'s role from ${user.role.replaceAll(
          "_",
          " "
        )} to ${readableRole}?`
      );

    if (!confirmed) {
      setSelectedRoles(
        (current) => ({
          ...current,
          [user._id]: user.role,
        })
      );

      return;
    }

    try {
      setProcessingId(user._id);

      const response =
        await api.patch(
          `/admin/users/${user._id}/role`,
          {
            role: newRole,
          }
        );

      toast.success(
        response.data.message ||
          "Role updated successfully."
      );

      await loadUsers();
    } catch (error) {
      setSelectedRoles(
        (current) => ({
          ...current,
          [user._id]: user.role,
        })
      );

      const message =
        error.response?.data?.message ||
        "Unable to update role.";

      toast.error(message);
    } finally {
      setProcessingId(null);
    }
  };

  // =====================================================
  // ACTIVE / INACTIVE
  // =====================================================

  const handleStatusChange = async (
    user
  ) => {
    const newStatus = !user.isActive;

    const action = newStatus
      ? "activate"
      : "deactivate";

    const confirmed =
      window.confirm(
        `Are you sure you want to ${action} ${user.name}?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(user._id);

      const response =
        await api.patch(
          `/admin/users/${user._id}/status`,
          {
            isActive: newStatus,
          }
        );

      toast.success(
        response.data.message ||
          "User status updated."
      );

      await loadUsers();
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to update user status.";

      toast.error(message);
    } finally {
      setProcessingId(null);
    }
  };

  // =====================================================
  // FORMAT DATE
  // =====================================================

  const formatDate = (date) => {
    if (!date) {
      return "Never";
    }

    return new Date(
      date
    ).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // =====================================================
  // ROLE LABEL
  // =====================================================

  const formatRole = (role) => {
    if (!role) {
      return "-";
    }

    return role
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/\b\w/g, (letter) =>
        letter.toUpperCase()
      );
  };

  // =====================================================
  // COUNTS
  // =====================================================

  const activeCount = users.filter(
    (user) => user.isActive
  ).length;

  const inactiveCount = users.filter(
    (user) => !user.isActive
  ).length;

  const approvedCount = users.filter(
    (user) =>
      user.approvalStatus === "APPROVED"
  ).length;

  return (
    <div className="space-y-6">

      {/* ================================================= */}
      {/* HEADER */}
      {/* ================================================= */}

      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">

        <div className="flex items-center gap-3">

          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <UserCog size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              User Management
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage user roles and account access.
            </p>
          </div>

        </div>

        <button
          type="button"
          onClick={loadUsers}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={17}
            className={
              loading
                ? "animate-spin"
                : ""
            }
          />

          Refresh
        </button>

      </div>

      {/* ================================================= */}
      {/* SUMMARY CARDS */}
      {/* ================================================= */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <SummaryCard
          title="Users"
          value={users.length}
          icon={Users}
          iconClass="bg-blue-50 text-blue-600"
        />

        <SummaryCard
          title="Active"
          value={activeCount}
          icon={CheckCircle2}
          iconClass="bg-green-50 text-green-600"
        />

        <SummaryCard
          title="Inactive"
          value={inactiveCount}
          icon={XCircle}
          iconClass="bg-red-50 text-red-600"
        />

        <SummaryCard
          title="Approved"
          value={approvedCount}
          icon={ShieldCheck}
          iconClass="bg-indigo-50 text-indigo-600"
        />

      </div>

      {/* ================================================= */}
      {/* FILTERS */}
      {/* ================================================= */}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

        <div className="grid gap-4 lg:grid-cols-[1fr_220px_220px]">

          {/* Search */}

          <div>

            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Search User
            </label>

            <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-50">

              <Search
                size={18}
                className="text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value
                  )
                }
                placeholder="Name, email or mobile..."
                className="w-full bg-transparent px-3 py-3 text-sm outline-none"
              />

            </div>

          </div>

          {/* Role */}

          <div>

            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Role
            </label>

            <select
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(
                  event.target.value
                )
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            >
              {FILTER_ROLES.map(
                (role) => (
                  <option
                    key={role.value}
                    value={role.value}
                  >
                    {role.label}
                  </option>
                )
              )}
            </select>

          </div>

          {/* Status */}

          <div>

            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Account Status
            </label>

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value
                )
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            >
              <option value="ALL">
                All Status
              </option>

              <option value="ACTIVE">
                Active
              </option>

              <option value="INACTIVE">
                Inactive
              </option>
            </select>

          </div>

        </div>

      </div>

      {/* ================================================= */}
      {/* USER TABLE */}
      {/* ================================================= */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-200 px-6 py-5">

          <h2 className="font-bold text-slate-900">
            System Users
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Change user roles or activate/deactivate accounts.
          </p>

        </div>

        {loading ? (
          <div className="flex min-h-80 items-center justify-center">

            <div className="text-center">

              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />

              <p className="mt-4 text-sm text-slate-500">
                Loading users...
              </p>

            </div>

          </div>
        ) : users.length === 0 ? (
          <div className="flex min-h-80 items-center justify-center">

            <div className="text-center">

              <Users
                size={40}
                className="mx-auto text-slate-300"
              />

              <h3 className="mt-4 font-bold text-slate-700">
                No Users Found
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Try changing the search or filters.
              </p>

            </div>

          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="min-w-full">

              <thead className="bg-slate-50">

                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">

                  <th className="px-6 py-4">
                    User
                  </th>

                  <th className="px-6 py-4">
                    Contact
                  </th>

                  <th className="px-6 py-4">
                    Approval
                  </th>

                  <th className="px-6 py-4">
                    Role
                  </th>

                  <th className="px-6 py-4">
                    Status
                  </th>

                  <th className="px-6 py-4">
                    Last Login
                  </th>

                  <th className="px-6 py-4 text-right">
                    Action
                  </th>

                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {users.map((user) => {
                  const isSuperAdmin =
                    user.role ===
                    "SUPER_ADMIN";

                  const isCurrentUser =
                    loggedInUser?.id ===
                      user._id ||
                    loggedInUser?._id ===
                      user._id;

                  const processing =
                    processingId ===
                    user._id;

                  const roleChanged =
                    selectedRoles[
                      user._id
                    ] &&
                    selectedRoles[
                      user._id
                    ] !== user.role;

                  return (
                    <tr
                      key={user._id}
                      className="align-top hover:bg-slate-50/60"
                    >

                      {/* USER */}

                      <td className="px-6 py-5">

                        <div className="flex min-w-52 items-center gap-3">

                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                              isSuperAdmin
                                ? "bg-purple-50 text-purple-600"
                                : "bg-blue-50 text-blue-600"
                            }`}
                          >
                            {isSuperAdmin ? (
                              <Shield
                                size={20}
                              />
                            ) : (
                              <UserCog
                                size={20}
                              />
                            )}
                          </div>

                          <div>

                            <div className="flex items-center gap-2">

                              <p className="font-semibold text-slate-800">
                                {user.name}
                              </p>

                              {isCurrentUser && (
                                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-600">
                                  You
                                </span>
                              )}

                            </div>

                            <div className="mt-1 flex items-center gap-1 text-xs text-slate-400">

                              <CalendarDays
                                size={12}
                              />

                              Registered{" "}
                              {formatDate(
                                user.createdAt
                              )}

                            </div>

                          </div>

                        </div>

                      </td>

                      {/* CONTACT */}

                      <td className="px-6 py-5">

                        <div className="min-w-52">

                          <p className="text-sm font-medium text-slate-700">
                            {user.mobile}
                          </p>

                          <p className="mt-1 text-sm text-slate-500">
                            {user.email}
                          </p>

                        </div>

                      </td>

                      {/* APPROVAL */}

                      <td className="px-6 py-5">

                        <ApprovalBadge
                          status={
                            user.approvalStatus
                          }
                        />

                      </td>

                      {/* ROLE */}

                      <td className="px-6 py-5">

                        {isSuperAdmin ? (
                          <div className="min-w-40">

                            <span className="inline-flex rounded-lg bg-purple-50 px-3 py-2 text-sm font-semibold text-purple-700">
                              Super Admin
                            </span>

                          </div>
                        ) : (
                          <div className="min-w-48 space-y-2">

                            <select
                              value={
                                selectedRoles[
                                  user._id
                                ] ||
                                user.role
                              }
                              onChange={(
                                event
                              ) =>
                                handleRoleSelect(
                                  user._id,
                                  event
                                    .target
                                    .value
                                )
                              }
                              disabled={
                                processing ||
                                user.approvalStatus !==
                                  "APPROVED"
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                            >

                              {ROLE_OPTIONS.map(
                                (role) => (
                                  <option
                                    key={
                                      role.value
                                    }
                                    value={
                                      role.value
                                    }
                                  >
                                    {
                                      role.label
                                    }
                                  </option>
                                )
                              )}

                            </select>

                            {roleChanged && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateRole(
                                    user
                                  )
                                }
                                disabled={
                                  processing
                                }
                                className="w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                              >
                                Save Role
                              </button>
                            )}

                          </div>
                        )}

                      </td>

                      {/* STATUS */}

                      <td className="px-6 py-5">

                        <StatusBadge
                          active={
                            user.isActive
                          }
                        />

                      </td>

                      {/* LAST LOGIN */}

                      <td className="px-6 py-5">

                        <div className="min-w-44">

                          {user.lastLoginAt ? (
                            <>
                              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">

                                <Clock3
                                  size={14}
                                />

                                {formatDate(
                                  user.lastLoginAt
                                )}

                              </div>

                              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">

                                <Smartphone
                                  size={13}
                                />

                                {user.lastLoginPlatform ||
                                  "UNKNOWN"}

                              </div>
                            </>
                          ) : (
                            <span className="text-sm text-slate-400">
                              Never logged in
                            </span>
                          )}

                        </div>

                      </td>

                      {/* ACTION */}

                      <td className="px-6 py-5 text-right">

                        {isSuperAdmin ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">

                            <ShieldCheck
                              size={14}
                            />

                            Protected

                          </span>
                        ) : user.approvalStatus !==
                          "APPROVED" ? (
                          <span className="text-xs font-medium text-slate-400">
                            Approval required
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusChange(
                                user
                              )
                            }
                            disabled={
                              processing ||
                              (isCurrentUser &&
                                user.isActive)
                            }
                            className={`min-w-28 rounded-lg px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              user.isActive
                                ? "border border-red-200 bg-white text-red-600 hover:bg-red-50"
                                : "bg-green-600 text-white hover:bg-green-700"
                            }`}
                            title={
                              isCurrentUser
                                ? "You cannot deactivate your own account"
                                : ""
                            }
                          >
                            {processing
                              ? "Updating..."
                              : user.isActive
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                        )}

                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>
        )}

      </div>

    </div>
  );
}

// =====================================================
// SUMMARY CARD
// =====================================================

function SummaryCard({
  title,
  value,
  icon: Icon,
  iconClass,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">

        <div>
          <p className="text-sm font-medium text-slate-500">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold text-slate-900">
            {value}
          </p>
        </div>

        <div
          className={`rounded-xl p-3 ${iconClass}`}
        >
          <Icon size={23} />
        </div>

      </div>

    </div>
  );
}

// =====================================================
// APPROVAL BADGE
// =====================================================

function ApprovalBadge({
  status,
}) {
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700">

        <CheckCircle2 size={13} />

        Approved

      </span>
    );
  }

  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">

        <XCircle size={13} />

        Rejected

      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">

      <Clock3 size={13} />

      Pending

    </span>
  );
}

// =====================================================
// ACTIVE STATUS BADGE
// =====================================================

function StatusBadge({
  active,
}) {
  return active ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700">

      <Activity size={13} />

      Active

    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">

      <Activity size={13} />

      Inactive

    </span>
  );
}