import {
  useEffect,
  useState,
} from "react";

import {
  Check,
  Clock3,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";

import toast from "react-hot-toast";

import api from "../../services/api";

const ROLE_OPTIONS = [
  {
    value: "BOOKING_USER",
    label: "Booking User",
  },
  {
    value: "BILLING_USER",
    label: "Billing User",
  },
  {
    value: "MANAGER",
    label: "Manager",
  },
  {
    value: "ADMIN",
    label: "Admin",
  },
];

export default function UserApproval() {
  const [users, setUsers] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [processingId, setProcessingId] =
    useState(null);

  const [selectedRoles, setSelectedRoles] =
    useState({});

  // ============================================
  // LOAD PENDING USERS
  // ============================================

  const loadPendingUsers = async () => {
    try {
      setLoading(true);

      const response = await api.get(
        "/admin/users/pending"
      );

      const pendingUsers =
        response.data.users || [];

      setUsers(pendingUsers);

      const roles = {};

      pendingUsers.forEach((user) => {
        roles[user._id] =
          user.role || "BOOKING_USER";
      });

      setSelectedRoles(roles);
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to load pending users.";

      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPendingUsers();
  }, []);

  // ============================================
  // ROLE CHANGE
  // ============================================

  const handleRoleChange = (
    userId,
    role
  ) => {
    setSelectedRoles((current) => ({
      ...current,
      [userId]: role,
    }));
  };

  // ============================================
  // APPROVE
  // ============================================

  const handleApprove = async (user) => {
    const role =
      selectedRoles[user._id];

    if (!role) {
      toast.error(
        "Please select a role."
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Approve ${user.name} as ${role.replaceAll(
          "_",
          " "
        )}?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(user._id);

      const response = await api.patch(
        `/admin/users/${user._id}/approve`,
        {
          role,
        }
      );

      toast.success(
        response.data.message ||
          "User approved successfully."
      );

      setUsers((current) =>
        current.filter(
          (item) =>
            item._id !== user._id
        )
      );
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to approve user.";

      toast.error(message);
    } finally {
      setProcessingId(null);
    }
  };

  // ============================================
  // REJECT
  // ============================================

  const handleReject = async (user) => {
    const confirmed =
      window.confirm(
        `Reject registration for ${user.name}?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(user._id);

      const response = await api.patch(
        `/admin/users/${user._id}/reject`
      );

      toast.success(
        response.data.message ||
          "User rejected."
      );

      setUsers((current) =>
        current.filter(
          (item) =>
            item._id !== user._id
        )
      );
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to reject user.";

      toast.error(message);
    } finally {
      setProcessingId(null);
    }
  };

  // ============================================
  // DATE
  // ============================================

  const formatDate = (date) => {
    if (!date) {
      return "-";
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

  return (
    <div className="space-y-6">

      {/* ====================================== */}
      {/* HEADER */}
      {/* ====================================== */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <UserCheck size={23} />
            </div>

            <div>

              <h1 className="text-2xl font-bold text-slate-900">
                User Approval
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Review and approve newly registered users.
              </p>

            </div>

          </div>

        </div>

        <button
          type="button"
          onClick={loadPendingUsers}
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

      {/* ====================================== */}
      {/* SUMMARY */}
      {/* ====================================== */}

      <div className="grid gap-4 sm:grid-cols-3">

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <p className="text-sm font-medium text-slate-500">
                Pending Approval
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {users.length}
              </p>

            </div>

            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <Clock3 size={23} />
            </div>

          </div>

        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <p className="text-sm font-medium text-slate-500">
                Approval Access
              </p>

              <p className="mt-2 text-lg font-bold text-slate-900">
                Admin
              </p>

            </div>

            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <ShieldCheck size={23} />
            </div>

          </div>

        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <p className="text-sm font-medium text-slate-500">
                Default Role
              </p>

              <p className="mt-2 text-lg font-bold text-slate-900">
                Booking User
              </p>

            </div>

            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <Users size={23} />
            </div>

          </div>

        </div>

      </div>

      {/* ====================================== */}
      {/* TABLE */}
      {/* ====================================== */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-200 px-6 py-5">

          <h2 className="font-bold text-slate-900">
            Pending Registrations
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Select the appropriate role before approving a user.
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
          <div className="flex min-h-80 items-center justify-center p-6">

            <div className="text-center">

              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-green-50 text-green-600">
                <UserCheck size={30} />
              </div>

              <h3 className="mt-4 text-lg font-bold text-slate-800">
                No Pending Users
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                All registration requests have been processed.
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
                    Registered
                  </th>

                  <th className="px-6 py-4">
                    Role
                  </th>

                  <th className="px-6 py-4">
                    Status
                  </th>

                  <th className="px-6 py-4 text-right">
                    Action
                  </th>

                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {users.map((user) => {

                  const processing =
                    processingId ===
                    user._id;

                  return (
                    <tr
                      key={user._id}
                      className="hover:bg-slate-50/70"
                    >

                      {/* USER */}

                      <td className="whitespace-nowrap px-6 py-5">

                        <div className="flex items-center gap-3">

                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">

                            <UserRound size={19} />

                          </div>

                          <div>

                            <p className="font-semibold text-slate-800">
                              {user.name}
                            </p>

                            <p className="text-xs text-slate-400">
                              {user._id}
                            </p>

                          </div>

                        </div>

                      </td>

                      {/* CONTACT */}

                      <td className="whitespace-nowrap px-6 py-5">

                        <p className="text-sm font-medium text-slate-700">
                          {user.mobile}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          {user.email}
                        </p>

                      </td>

                      {/* DATE */}

                      <td className="whitespace-nowrap px-6 py-5 text-sm text-slate-600">
                        {formatDate(
                          user.createdAt
                        )}
                      </td>

                      {/* ROLE */}

                      <td className="whitespace-nowrap px-6 py-5">

                        <select
                          value={
                            selectedRoles[
                              user._id
                            ] ||
                            "BOOKING_USER"
                          }
                          onChange={(event) =>
                            handleRoleChange(
                              user._id,
                              event.target
                                .value
                            )
                          }
                          disabled={processing}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
                                {role.label}
                              </option>
                            )
                          )}

                        </select>

                      </td>

                      {/* STATUS */}

                      <td className="whitespace-nowrap px-6 py-5">

                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">

                          <Clock3 size={13} />

                          Pending

                        </span>

                      </td>

                      {/* ACTION */}

                      <td className="whitespace-nowrap px-6 py-5">

                        <div className="flex justify-end gap-2">

                          <button
                            type="button"
                            onClick={() =>
                              handleApprove(
                                user
                              )
                            }
                            disabled={
                              processing
                            }
                            className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:opacity-50"
                          >

                            <Check size={16} />

                            Approve

                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleReject(
                                user
                              )
                            }
                            disabled={
                              processing
                            }
                            className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >

                            <X size={16} />

                            Reject

                          </button>

                        </div>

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