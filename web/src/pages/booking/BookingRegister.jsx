import PaymentLinkButton from "./PaymentLinkButton";

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import BookingPrint from "./BookingPrint";

import {
  ArrowLeft,
  Search,
  RefreshCw,
  Eye,
  X,
  Package,
  Printer,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  FileText,
  Barcode,
} from "lucide-react";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

// ======================================================
// HELPERS
// ======================================================

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value || 0));

const getCourierName = (courier) => {
  if (!courier) return "-";

  if (typeof courier === "string") {
    return courier;
  }

  return (
    courier.courierName ||
    courier.name ||
    courier.companyName ||
    "-"
  );
};

const getBookingList = (response) => {
  if (Array.isArray(response)) return response;

  if (Array.isArray(response?.bookings)) {
    return response.bookings;
  }

  if (Array.isArray(response?.data)) {
    return response.data;
  }

  if (Array.isArray(response?.data?.bookings)) {
    return response.data.bookings;
  }

  return [];
};

const statusClass = (status) => {
  const value = String(status || "").toUpperCase();

  if (["DELIVERED", "COMPLETED"].includes(value)) {
    return "bg-green-100 text-green-700";
  }

  if (
    ["CANCELLED", "FAILED", "RETURNED"].includes(value)
  ) {
    return "bg-red-100 text-red-700";
  }

  if (["BOOKED", "PENDING"].includes(value)) {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-blue-100 text-blue-700";
};

// ======================================================
// DETAIL ITEM
// ======================================================

function DetailItem({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-semibold text-slate-800">
        {value === null ||
        value === undefined ||
        value === ""
          ? "-"
          : value}
      </p>
    </div>
  );
}

// ======================================================
// BOOKING DETAILS MODAL
// ======================================================

function BookingDetailsModal({
  booking,
  onClose,
  onPrint,
}) {
  if (!booking) return null;

  const sender = booking.sender || {};
  const receiver = booking.receiver || {};
  const charges = booking.charges || {};

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Booking Details"
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* MODAL HEADER */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Booking Details
            </h2>

            <p className="text-sm text-slate-500">
              {booking.bookingNumber}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-slate-100"
            aria-label="Close booking details"
          >
            <X size={22} />
          </button>
        </div>

        <div className="space-y-6 p-5">
          {/* BOOKING INFORMATION */}
          <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <DetailItem
              label="Booking Number"
              value={booking.bookingNumber}
            />

            <DetailItem
              label="AWB Number"
              value={booking.awbNumber}
            />

            <DetailItem
              label="Booking Date"
              value={formatDate(
                booking.bookingDate ||
                  booking.createdAt
              )}
            />

            <DetailItem
              label="Status"
              value={booking.status}
            />

            <DetailItem
              label="Booking Type"
              value={booking.bookingType}
            />

            <DetailItem
              label="Courier"
              value={getCourierName(booking.courier)}
            />

            <DetailItem
              label="Payment Mode"
              value={booking.paymentMode}
            />

            <DetailItem
              label="Payment Status"
              value={booking.paymentStatus}
            />
          </div>

          {/* SENDER AND RECEIVER */}
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="mb-4 border-b pb-3 font-bold text-slate-800">
                Sender Details
              </h3>

              <div className="grid gap-4">
                <DetailItem
                  label="Name"
                  value={sender.name}
                />

                <DetailItem
                  label="Mobile"
                  value={sender.mobile}
                />

                <DetailItem
                  label="Email"
                  value={sender.email}
                />

                <DetailItem
                  label="Address"
                  value={sender.address}
                />

                <DetailItem
                  label="Pincode"
                  value={sender.pincode}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="mb-4 border-b pb-3 font-bold text-slate-800">
                Receiver Details
              </h3>

              <div className="grid gap-4">
                <DetailItem
                  label="Name"
                  value={receiver.name}
                />

                <DetailItem
                  label="Mobile"
                  value={receiver.mobile}
                />

                <DetailItem
                  label="Address"
                  value={receiver.address}
                />

                <DetailItem
                  label="City"
                  value={receiver.city}
                />

                <DetailItem
                  label="State"
                  value={receiver.state}
                />

                <DetailItem
                  label="Pincode"
                  value={receiver.pincode}
                />
              </div>
            </div>
          </div>

          {/* SHIPMENT DETAILS */}
          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-4 border-b pb-3 font-bold text-slate-800">
              Shipment Details
            </h3>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <DetailItem
                label="Shipment Type"
                value={booking.shipmentType}
              />

              <DetailItem
                label="Mode"
                value={booking.mode}
              />

              <DetailItem
                label="Weight"
                value={`${booking.weightGrams ?? 0} grams`}
              />

              <DetailItem
                label="Pieces"
                value={String(booking.pieces ?? 1)}
              />

              <DetailItem
                label="Declared Value"
                value={formatMoney(
                  booking.declaredValue
                )}
              />

              <DetailItem
                label="Description"
                value={booking.description}
              />

              <DetailItem
                label="Remarks"
                value={booking.remarks}
              />
            </div>
          </div>

          {/* CHARGES */}
          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-4 border-b pb-3 font-bold text-slate-800">
              Booking Charges
            </h3>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <DetailItem
                label="Freight"
                value={formatMoney(
                  charges.baseRate
                )}
              />

              <DetailItem
                label="Fuel Surcharge"
                value={formatMoney(
                  charges.fuelSurcharge
                )}
              />

              <DetailItem
                label="GST"
                value={formatMoney(
                  charges.gstAmount
                )}
              />

              <DetailItem
                label="Other Charges"
                value={formatMoney(
                  charges.otherCharges
                )}
              />

              <DetailItem
                label="Total Amount"
                value={formatMoney(
                  charges.totalAmount
                )}
              />
            </div>
          </div>
        </div>

        {/* MODAL ACTIONS */}
        <div className="sticky bottom-0 flex flex-wrap justify-end gap-3 border-t bg-white p-4">
          <button
            type="button"
            onClick={() => onPrint(booking, "receipt")}
            className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
          >
            <FileText size={16} />
            Print Receipt
          </button>
          <PaymentLinkButton booking={booking} />

          <button
            type="button"
            onClick={() => onPrint(booking, "label")}
            className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700"
          >
            <Barcode size={16} />
            Print Label
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ======================================================
// MAIN BOOKING REGISTER
// ======================================================

export default function BookingRegister() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState("ALL");
  const [typeFilter, setTypeFilter] =
    useState("ALL");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedBooking, setSelectedBooking] =
    useState(null);

  // NEW PRINT STATES
  const [printBooking, setPrintBooking] =
    useState(null);

  const [printType, setPrintType] =
    useState("receipt");

  // ====================================================
  // LOAD BOOKINGS
  // ====================================================

  const fetchBookings = async (signal) => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/bookings`,
        {
          signal,
          headers: {
            ...(token
              ? {
                  Authorization: `Bearer ${token}`,
                }
              : {}),
          },
        }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message ||
            "Unable to load bookings."
        );
      }

      if (signal?.aborted) return;

      setBookings(getBookingList(result));
    } catch (err) {
      if (err.name === "AbortError") return;

      setError(err.message);
      setBookings([]);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    fetchBookings(controller.signal);

    return () => controller.abort();
  }, []);

  // ====================================================
  // PRINT ACTION
  // ====================================================

  const openPrint = (booking, type) => {
    setSelectedBooking(null);

    setPrintType(type);
    setPrintBooking(booking);
  };

  const closePrint = () => {
    setPrintBooking(null);
  };

  // ====================================================
  // FILTER BOOKINGS
  // ====================================================

  const filteredBookings = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return bookings.filter((booking) => {
      const values = [
        booking.bookingNumber,
        booking.awbNumber,
        booking.sender?.name,
        booking.sender?.mobile,
        booking.receiver?.name,
        booking.receiver?.mobile,
        booking.receiver?.city,
        booking.receiver?.pincode,
        getCourierName(booking.courier),
      ];

      const matchesSearch =
        !keyword ||
        values.some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(keyword)
        );

      const matchesStatus =
        statusFilter === "ALL" ||
        String(booking.status || "")
          .toUpperCase() === statusFilter;

      const matchesType =
        typeFilter === "ALL" ||
        String(booking.bookingType || "")
          .toUpperCase() === typeFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesType
      );
    });
  }, [
    bookings,
    search,
    statusFilter,
    typeFilter,
  ]);

  // ====================================================
  // PAGINATION
  // ====================================================

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredBookings.length / pageSize
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const paginatedBookings =
    filteredBookings.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize
    );

  const updateSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const updateStatus = (value) => {
    setStatusFilter(value);
    setPage(1);
  };

  const updateType = (value) => {
    setTypeFilter(value);
    setPage(1);
  };

  // ====================================================
  // PAGE
  // ====================================================

  return (
    <div className="w-full min-w-0 space-y-5 pb-8">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <Package size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Booking Register
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              View, search, print and manage courier bookings
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fetchBookings()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={
                loading ? "animate-spin" : ""
              }
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-900"
          >
            <ArrowLeft size={16} />
            Dashboard
          </button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search
            size={18}
            className="absolute left-3 top-3 text-slate-400"
          />

          <input
            type="text"
            value={search}
            onChange={(event) =>
              updateSearch(event.target.value)
            }
            placeholder="Search Booking, AWB, Sender, Receiver, Mobile..."
            className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) =>
            updateStatus(event.target.value)
          }
          className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
        >
          <option value="ALL">
            All Statuses
          </option>
          <option value="BOOKED">
            Booked
          </option>
          <option value="PENDING">
            Pending
          </option>
          <option value="PICKED_UP">
            Picked Up
          </option>
          <option value="IN_TRANSIT">
            In Transit
          </option>
          <option value="DELIVERED">
            Delivered
          </option>
          <option value="RETURNED">
            Returned
          </option>
          <option value="CANCELLED">
            Cancelled
          </option>
        </select>

        <select
          value={typeFilter}
          onChange={(event) =>
            updateType(event.target.value)
          }
          className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
        >
          <option value="ALL">
            All Booking Types
          </option>
          <option value="WALK_IN">
            Walk-in
          </option>
          <option value="CREDIT">
            Credit
          </option>
        </select>
      </div>

      {/* TOTAL RECORDS */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            Total Records:{" "}
            <strong>
              {filteredBookings.length}
            </strong>
          </p>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            Show

            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(
                  Number(event.target.value)
                );
                setPage(1);
              }}
              className="rounded border border-slate-300 px-2 py-1"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>

            entries
          </label>
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* BOOKING TABLE */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1350px] border-collapse text-left text-sm">
            <thead className="bg-slate-800 text-white">
              <tr>
                <th className="px-4 py-3">
                  S.No
                </th>
                <th className="px-4 py-3">
                  Booking Date
                </th>
                <th className="px-4 py-3">
                  Booking No
                </th>
                <th className="px-4 py-3">
                  AWB No
                </th>
                <th className="px-4 py-3">
                  Courier
                </th>
                <th className="px-4 py-3">
                  Sender
                </th>
                <th className="px-4 py-3">
                  Receiver
                </th>
                <th className="px-4 py-3">
                  Destination
                </th>
                <th className="px-4 py-3">
                  Weight
                </th>
                <th className="px-4 py-3">
                  Amount
                </th>
                <th className="px-4 py-3">
                  Status
                </th>
                <th className="px-4 py-3">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={12}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    Loading booking records...
                  </td>
                </tr>
              ) : paginatedBookings.length === 0 ? (
                <tr>
                  <td
                    colSpan={12}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    No bookings found.
                  </td>
                </tr>
              ) : (
                paginatedBookings.map(
                  (booking, index) => (
                    <tr
                      key={
                        booking._id ||
                        booking.bookingNumber ||
                        index
                      }
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        {(currentPage - 1) *
                          pageSize +
                          index +
                          1}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDate(
                          booking.bookingDate ||
                            booking.createdAt
                        )}
                      </td>

                      <td className="px-4 py-3 font-semibold text-blue-700">
                        {booking.bookingNumber ||
                          "-"}
                      </td>

                      <td className="px-4 py-3 font-medium">
                        {booking.awbNumber ||
                          "-"}
                      </td>

                      <td className="px-4 py-3">
                        {getCourierName(
                          booking.courier
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {booking.sender?.name ||
                            "-"}
                        </div>

                        <div className="text-xs text-slate-500">
                          {booking.sender?.mobile}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {booking.receiver?.name ||
                            "-"}
                        </div>

                        <div className="text-xs text-slate-500">
                          {booking.receiver?.mobile}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        {booking.receiver?.city ||
                          "-"}
                      </td>

                      <td className="px-4 py-3">
                        {booking.weightGrams ??
                          0}{" "}
                        g
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 font-semibold">
                        {formatMoney(
                          booking.charges
                            ?.totalAmount
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass(
                            booking.status
                          )}`}
                        >
                          {booking.status ||
                            "-"}
                        </span>
                      </td>

                      {/* ACTION BUTTONS */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* VIEW */}
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedBooking(
                                booking
                              )
                            }
                            title="View Booking"
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            <Eye size={15} />
                            View
                          </button>

                          {/* RECEIPT */}
                          <button
                            type="button"
                            onClick={() =>
                              openPrint(
                                booking,
                                "receipt"
                              )
                            }
                            title="Print A4 Booking Receipt"
                            className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-100"
                          >
                            <Printer size={15} />
                            Receipt
                          </button>

                          {/* SHIPPING LABEL */}
                          <button
                            type="button"
                            onClick={() =>
                              openPrint(
                                booking,
                                "label"
                              )
                            }
                            title="Print Courier Shipping Label"
                            className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                          >
                            <Barcode size={15} />
                            Label
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                )
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4">
          <p className="text-sm text-slate-500">
            Showing{" "}
            {filteredBookings.length
              ? (currentPage - 1) *
                  pageSize +
                1
              : 0}
            {" - "}
            {Math.min(
              currentPage * pageSize,
              filteredBookings.length
            )}{" "}
            of {filteredBookings.length}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setPage((previous) =>
                  Math.max(
                    1,
                    previous - 1
                  )
                )
              }
              disabled={currentPage === 1}
              className="rounded-lg border border-slate-300 p-2 disabled:opacity-40"
            >
              <ChevronLeft size={18} />
            </button>

            <span className="text-sm font-semibold">
              Page {currentPage} of{" "}
              {totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setPage((previous) =>
                  Math.min(
                    totalPages,
                    previous + 1
                  )
                )
              }
              disabled={
                currentPage >= totalPages
              }
              className="rounded-lg border border-slate-300 p-2 disabled:opacity-40"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* BOOKING DETAILS MODAL */}
      {selectedBooking && !printBooking && (
        <BookingDetailsModal
          booking={selectedBooking}
          onClose={() =>
            setSelectedBooking(null)
          }
          onPrint={openPrint}
        />
      )}

      {/* PRINT RECEIPT / SHIPPING LABEL */}
      {printBooking && (
        <BookingPrint
          booking={printBooking}
          type={printType}
          onClose={closePrint}
        />
      )}
    </div>
  );
}
