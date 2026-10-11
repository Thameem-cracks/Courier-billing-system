import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Building2,
  CheckCircle2,
  Edit3,
  ImagePlus,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";

import toast from "react-hot-toast";

import api from "../../services/api";

// =====================================================
// EMPTY FORM
// =====================================================

const EMPTY_FORM = {
  courierCode: "",
  courierName: "",
  shortName: "",
  contactPerson: "",
  mobile: "",
  alternateMobile: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "Tamil Nadu",
  pincode: "",
  gstNumber: "",
  panNumber: "",
  awbPrefix: "",
  awbNumberLength: "",
  trackingUrl: "",
};

// =====================================================
// COURIER MASTER
// =====================================================

export default function CourierMaster() {
  const [couriers, setCouriers] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [uploadingLogo, setUploadingLogo] =
    useState(false);

  const [processingId, setProcessingId] =
    useState(null);

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("ALL");

  const [showForm, setShowForm] =
    useState(false);

  const [editingCourier, setEditingCourier] =
    useState(null);

  const [form, setForm] =
    useState(EMPTY_FORM);

  // Logo
  const [logoFile, setLogoFile] =
    useState(null);

  const [logoPreview, setLogoPreview] =
    useState("");

  // =====================================================
  // LOAD COURIERS
  // =====================================================

  const loadCouriers = useCallback(
    async () => {
      try {
        setLoading(true);

        const params = {};

        if (search.trim()) {
          params.search =
            search.trim();
        }

        if (
          statusFilter !== "ALL"
        ) {
          params.status =
            statusFilter;
        }

        const response =
          await api.get(
            "/couriers",
            {
              params,
            }
          );

        setCouriers(
          response.data.couriers ||
            []
        );
      } catch (error) {
        console.error(
          "Load Couriers Error:",
          error
        );

        toast.error(
          error.response?.data
            ?.message ||
            "Unable to load couriers."
        );
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter]
  );

  // =====================================================
  // SEARCH DEBOUNCE
  // =====================================================

  useEffect(() => {
    const timer =
      setTimeout(() => {
        loadCouriers();
      }, 300);

    return () =>
      clearTimeout(timer);
  }, [loadCouriers]);

  // =====================================================
  // CLEAN OBJECT URL
  // =====================================================

  useEffect(() => {
    return () => {
      if (
        logoPreview &&
        logoPreview.startsWith(
          "blob:"
        )
      ) {
        URL.revokeObjectURL(
          logoPreview
        );
      }
    };
  }, [logoPreview]);

  // =====================================================
  // FORM CHANGE
  // =====================================================

  const handleChange = (
    event
  ) => {
    const {
      name,
      value,
    } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  // =====================================================
  // OPEN ADD FORM
  // =====================================================

  const openAddForm = () => {
    setEditingCourier(null);

    setForm({
      ...EMPTY_FORM,
    });

    setLogoFile(null);
    setLogoPreview("");

    setShowForm(true);
  };

  // =====================================================
  // OPEN EDIT FORM
  // =====================================================

  const openEditForm = (
    courier
  ) => {
    setEditingCourier(
      courier
    );

    setForm({
      courierCode:
        courier.courierCode ||
        "",

      courierName:
        courier.courierName ||
        "",

      shortName:
        courier.shortName ||
        "",

      contactPerson:
        courier.contactPerson ||
        "",

      mobile:
        courier.mobile ||
        "",

      alternateMobile:
        courier.alternateMobile ||
        "",

      email:
        courier.email ||
        "",

      addressLine1:
        courier.addressLine1 ||
        "",

      addressLine2:
        courier.addressLine2 ||
        "",

      city:
        courier.city ||
        "",

      state:
        courier.state ||
        "",

      pincode:
        courier.pincode ||
        "",

      gstNumber:
        courier.gstNumber ||
        "",

      panNumber:
        courier.panNumber ||
        "",

      awbPrefix:
        courier.awbPrefix ||
        "",

      awbNumberLength:
        courier.awbNumberLength ||
        "",

      trackingUrl:
        courier.trackingUrl ||
        "",
    });

    setLogoFile(null);

    setLogoPreview(
      courier.logo?.url ||
        ""
    );

    setShowForm(true);
  };

  // =====================================================
  // CLOSE FORM
  // =====================================================

  const closeForm = () => {
    if (
      saving ||
      uploadingLogo
    ) {
      return;
    }

    setShowForm(false);

    setEditingCourier(null);

    setForm({
      ...EMPTY_FORM,
    });

    setLogoFile(null);

    setLogoPreview("");
  };

  // =====================================================
  // LOGO SELECTION
  // =====================================================

  const handleLogoChange = (
    event
  ) => {
    const file =
      event.target
        .files?.[0];

    if (!file) {
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (
      !allowedTypes.includes(
        file.type
      )
    ) {
      toast.error(
        "Only JPG, PNG and WEBP images are allowed."
      );

      event.target.value =
        "";

      return;
    }

    // Maximum 5 MB
    const maxSize =
      5 * 1024 * 1024;

    if (
      file.size >
      maxSize
    ) {
      toast.error(
        "Logo size must be below 5 MB."
      );

      event.target.value =
        "";

      return;
    }

    // Remove previous local preview
    if (
      logoPreview &&
      logoPreview.startsWith(
        "blob:"
      )
    ) {
      URL.revokeObjectURL(
        logoPreview
      );
    }

    setLogoFile(file);

    const preview =
      URL.createObjectURL(
        file
      );

    setLogoPreview(
      preview
    );
  };

  // =====================================================
  // CANCEL SELECTED LOGO
  // =====================================================

  const cancelSelectedLogo =
    () => {
      if (
        logoPreview &&
        logoPreview.startsWith(
          "blob:"
        )
      ) {
        URL.revokeObjectURL(
          logoPreview
        );
      }

      setLogoFile(null);

      if (
        editingCourier
          ?.logo?.url
      ) {
        setLogoPreview(
          editingCourier.logo
            .url
        );
      } else {
        setLogoPreview("");
      }
    };

  // =====================================================
  // UPLOAD LOGO
  // =====================================================

  // =====================================================
// UPLOAD / REPLACE LOGO
// =====================================================

const uploadLogo = async (
  courierId
) => {
  if (!logoFile) {
    return null;
  }

  try {
    setUploadingLogo(true);

    const formData =
      new FormData();

    formData.append(
      "logo",
      logoFile,
      logoFile.name
    );

    console.log(
      "Uploading Courier Logo:",
      {
        courierId,
        fileName:
          logoFile.name,
        fileType:
          logoFile.type,
        fileSize:
          logoFile.size,
      }
    );

    const response =
      await api.patch(
        `/couriers/${courierId}/logo`,
        formData,
        {
          headers: {
            "Content-Type":
              undefined,
          },
        }
      );

    console.log(
      "Logo Upload Success:",
      response.data
    );

    return response.data;
  } catch (error) {
    console.error(
      "Logo Upload Error:",
      error
    );

    console.error(
      "Logo Upload Status:",
      error.response
        ?.status
    );

    console.error(
      "Logo Upload Response:",
      error.response
        ?.data
    );

    const message =
      error.response?.data
        ?.message ||
      error.message ||
      "Unable to upload courier logo.";

    throw new Error(
      message
    );
  } finally {
    setUploadingLogo(
      false
    );
  }
};

  // =====================================================
  // VALIDATE FORM
  // =====================================================

  const validateForm = () => {
    if (
      !form.courierCode.trim()
    ) {
      toast.error(
        "Courier code is required."
      );

      return false;
    }

    if (
      !form.courierName.trim()
    ) {
      toast.error(
        "Courier name is required."
      );

      return false;
    }

    if (
      form.mobile &&
      !/^\d{10}$/.test(
        form.mobile
          .replace(/\D/g, "")
      )
    ) {
      toast.error(
        "Mobile number must contain 10 digits."
      );

      return false;
    }

    if (
      form.alternateMobile &&
      !/^\d{10}$/.test(
        form.alternateMobile
          .replace(/\D/g, "")
      )
    ) {
      toast.error(
        "Alternate mobile number must contain 10 digits."
      );

      return false;
    }

    if (
      form.pincode &&
      !/^\d{6}$/.test(
        form.pincode.trim()
      )
    ) {
      toast.error(
        "Pincode must contain 6 digits."
      );

      return false;
    }

    return true;
  };

  // =====================================================
  // SAVE COURIER
  // =====================================================

  // =====================================================
// SAVE COURIER
// =====================================================

const handleSubmit = async (
  event
) => {
  event.preventDefault();

  if (!validateForm()) {
    return;
  }

  try {
    setSaving(true);

    const payload = {
      ...form,

      courierCode:
        form.courierCode
          .trim()
          .toUpperCase(),

      courierName:
        form.courierName
          .trim(),

      shortName:
        form.shortName
          .trim()
          .toUpperCase(),

      mobile:
        form.mobile.replace(
          /\D/g,
          ""
        ),

      alternateMobile:
        form.alternateMobile.replace(
          /\D/g,
          ""
        ),

      email:
        form.email
          .trim()
          .toLowerCase(),

      gstNumber:
        form.gstNumber
          .trim()
          .toUpperCase(),

      panNumber:
        form.panNumber
          .trim()
          .toUpperCase(),

      awbPrefix:
        form.awbPrefix
          .trim()
          .toUpperCase(),

      awbNumberLength:
        Number(
          form.awbNumberLength
        ) || 0,

      trackingUrl:
        form.trackingUrl.trim(),
    };

    let courierId;

    // ==========================================
    // EDIT
    // ==========================================

    if (editingCourier) {
      const response =
        await api.put(
          `/couriers/${editingCourier._id}`,
          payload
        );

      courierId =
        response.data
          .courier?._id ||
        editingCourier._id;

      // ----------------------------------------
      // REPLACE LOGO
      // ----------------------------------------

      if (logoFile) {
        try {
          await uploadLogo(
            courierId
          );
        } catch (
          logoError
        ) {
          console.error(
            "Edit Logo Error:",
            logoError
          );

          toast.error(
            `Courier details updated, but logo upload failed: ${logoError.message}`
          );

          setShowForm(
            false
          );

          setEditingCourier(
            null
          );

          setForm({
            ...EMPTY_FORM,
          });

          setLogoFile(null);
          setLogoPreview("");

          await loadCouriers();

          return;
        }
      }

      toast.success(
        logoFile
          ? "Courier and logo updated successfully."
          : "Courier updated successfully."
      );
    }

    // ==========================================
    // CREATE
    // ==========================================

    else {
      const response =
        await api.post(
          "/couriers",
          payload
        );

      courierId =
        response.data
          .courier?._id;

      if (!courierId) {
        throw new Error(
          "Courier created but courier ID was not returned."
        );
      }

      // ----------------------------------------
      // UPLOAD LOGO
      // ----------------------------------------

      if (logoFile) {
        try {
          await uploadLogo(
            courierId
          );
        } catch (
          logoError
        ) {
          console.error(
            "Create Logo Error:",
            logoError
          );

          toast.error(
            `Courier created, but logo upload failed: ${logoError.message}`
          );

          setShowForm(
            false
          );

          setEditingCourier(
            null
          );

          setForm({
            ...EMPTY_FORM,
          });

          setLogoFile(null);
          setLogoPreview("");

          await loadCouriers();

          return;
        }
      }

      toast.success(
        logoFile
          ? "Courier and logo created successfully."
          : "Courier created successfully."
      );
    }

    // ==========================================
    // RESET
    // ==========================================

    setShowForm(false);

    setEditingCourier(
      null
    );

    setForm({
      ...EMPTY_FORM,
    });

    setLogoFile(null);
    setLogoPreview("");

    await loadCouriers();
  } catch (error) {
    console.error(
      "Save Courier Error:",
      error
    );

    console.error(
      "Save Courier Response:",
      error.response?.data
    );

    toast.error(
      error.response?.data
        ?.message ||
        error.message ||
        "Unable to save courier."
    );
  } finally {
    setSaving(false);

    setUploadingLogo(
      false
    );
  }
};

  // =====================================================
  // ACTIVATE / DEACTIVATE
  // =====================================================

  const handleStatusChange =
    async (courier) => {
      const newStatus =
        !courier.isActive;

      const action =
        newStatus
          ? "activate"
          : "deactivate";

      const confirmed =
        window.confirm(
          `Are you sure you want to ${action} ${courier.courierName}?`
        );

      if (!confirmed) {
        return;
      }

      try {
        setProcessingId(
          courier._id
        );

        const response =
          await api.patch(
            `/couriers/${courier._id}/status`,
            {
              isActive:
                newStatus,
            }
          );

        toast.success(
          response.data
            .message ||
            "Courier status updated."
        );

        await loadCouriers();
      } catch (error) {
        console.error(
          "Courier Status Error:",
          error
        );

        toast.error(
          error.response?.data
            ?.message ||
            "Unable to update courier status."
        );
      } finally {
        setProcessingId(
          null
        );
      }
    };

  // =====================================================
  // COUNTS
  // =====================================================

  const activeCount =
    couriers.filter(
      (courier) =>
        courier.isActive
    ).length;

  const inactiveCount =
    couriers.filter(
      (courier) =>
        !courier.isActive
    ).length;

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="space-y-6">

      {/* ================================================= */}
      {/* HEADER */}
      {/* ================================================= */}

      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Courier Master
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage courier
            companies, contact
            information, AWB
            configuration and
            logos.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">

          <button
            type="button"
            onClick={
              loadCouriers
            }
            disabled={
              loading
            }
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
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

          <button
            type="button"
            onClick={
              openAddForm
            }
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Plus
              size={18}
            />

            Add Courier
          </button>

        </div>

      </div>

      {/* ================================================= */}
      {/* SUMMARY CARDS */}
      {/* ================================================= */}

      <div className="grid gap-4 sm:grid-cols-3">

        <SummaryCard
          title="Couriers"
          value={
            couriers.length
          }
          icon={Package}
          iconClass="bg-blue-50 text-blue-600"
        />

        <SummaryCard
          title="Active"
          value={
            activeCount
          }
          icon={
            CheckCircle2
          }
          iconClass="bg-green-50 text-green-600"
        />

        <SummaryCard
          title="Inactive"
          value={
            inactiveCount
          }
          icon={
            XCircle
          }
          iconClass="bg-red-50 text-red-600"
        />

      </div>

      {/* ================================================= */}
      {/* SEARCH / FILTER */}
      {/* ================================================= */}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

        <div className="grid gap-4 md:grid-cols-[1fr_220px]">

          {/* SEARCH */}

          <div>

            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Search Courier
            </label>

            <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-50">

              <Search
                size={18}
                className="shrink-0 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(
                  event
                ) =>
                  setSearch(
                    event.target
                      .value
                  )
                }
                placeholder="Code, courier name, contact..."
                className="w-full bg-transparent px-3 py-3 text-sm text-slate-700 outline-none"
              />

              {search && (
                <button
                  type="button"
                  onClick={() =>
                    setSearch(
                      ""
                    )
                  }
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X
                    size={17}
                  />
                </button>
              )}

            </div>

          </div>

          {/* STATUS */}

          <div>

            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Status
            </label>

            <select
              value={
                statusFilter
              }
              onChange={(
                event
              ) =>
                setStatusFilter(
                  event.target
                    .value
                )
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            >
              <option value="ALL">
                All Couriers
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
      {/* COURIER TABLE */}
      {/* ================================================= */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-200 px-5 py-4">

          <h2 className="font-bold text-slate-900">
            Courier Companies
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Manage courier
            information and
            availability.
          </p>

        </div>

        {loading ? (
          <div className="flex min-h-72 items-center justify-center">

            <div className="text-center">

              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />

              <p className="mt-4 text-sm text-slate-500">
                Loading
                couriers...
              </p>

            </div>

          </div>
        ) : couriers.length ===
          0 ? (
          <div className="py-20 text-center">

            <Package
              size={44}
              className="mx-auto text-slate-300"
            />

            <h3 className="mt-4 font-bold text-slate-700">
              No Couriers
              Found
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Add a courier or
              change the current
              filters.
            </p>

            <button
              type="button"
              onClick={
                openAddForm
              }
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus
                size={17}
              />

              Add Courier
            </button>

          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="min-w-full">

              <thead className="bg-slate-50">

                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">

                  <th className="px-5 py-4">
                    Courier
                  </th>

                  <th className="px-5 py-4">
                    Contact
                  </th>

                  <th className="px-5 py-4">
                    Location
                  </th>

                  <th className="px-5 py-4">
                    AWB
                  </th>

                  <th className="px-5 py-4">
                    Status
                  </th>

                  <th className="px-5 py-4 text-right">
                    Action
                  </th>

                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {couriers.map(
                  (
                    courier
                  ) => (
                    <tr
                      key={
                        courier._id
                      }
                      className="align-middle transition hover:bg-slate-50/70"
                    >

                      {/* COURIER */}

                      <td className="px-5 py-4">

                        <div className="flex min-w-64 items-center gap-3">

                          {courier
                            .logo
                            ?.url ? (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">

                              <img
                                src={
                                  courier
                                    .logo
                                    .url
                                }
                                alt={
                                  courier.courierName
                                }
                                className="h-full w-full object-contain p-1.5"
                              />

                            </div>
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

                              <Building2
                                size={
                                  24
                                }
                              />

                            </div>
                          )}

                          <div>

                            <p className="font-bold text-slate-800">
                              {
                                courier.courierName
                              }
                            </p>

                            <p className="mt-1 text-xs font-bold text-blue-600">
                              {
                                courier.courierCode
                              }
                            </p>

                            {courier.shortName && (
                              <p className="mt-1 text-xs text-slate-400">
                                {
                                  courier.shortName
                                }
                              </p>
                            )}

                          </div>

                        </div>

                      </td>

                      {/* CONTACT */}

                      <td className="px-5 py-4">

                        <div className="min-w-48">

                          <p className="text-sm font-semibold text-slate-700">
                            {courier.contactPerson ||
                              "-"}
                          </p>

                          <p className="mt-1 text-sm text-slate-500">
                            {courier.mobile ||
                              "-"}
                          </p>

                          <p className="mt-1 max-w-52 truncate text-xs text-slate-400">
                            {courier.email ||
                              "-"}
                          </p>

                        </div>

                      </td>

                      {/* LOCATION */}

                      <td className="px-5 py-4">

                        <div className="flex min-w-40 items-start gap-2">

                          <MapPin
                            size={
                              16
                            }
                            className="mt-0.5 shrink-0 text-slate-400"
                          />

                          <div>

                            <p className="text-sm font-medium text-slate-700">
                              {courier.city ||
                                "-"}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                              {courier.state ||
                                "-"}
                            </p>

                            {courier.pincode && (
                              <p className="mt-1 text-xs text-slate-400">
                                {
                                  courier.pincode
                                }
                              </p>
                            )}

                          </div>

                        </div>

                      </td>

                      {/* AWB */}

                      <td className="px-5 py-4">

                        <div className="min-w-32">

                          <p className="text-sm font-semibold text-slate-700">
                            Prefix:{" "}
                            {courier.awbPrefix ||
                              "-"}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            Length:{" "}
                            {courier.awbNumberLength ||
                              "-"}
                          </p>

                        </div>

                      </td>

                      {/* STATUS */}

                      <td className="px-5 py-4">

                        {courier.isActive ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700">

                            <CheckCircle2
                              size={
                                13
                              }
                            />

                            Active

                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">

                            <XCircle
                              size={
                                13
                              }
                            />

                            Inactive

                          </span>
                        )}

                      </td>

                      {/* ACTION */}

                      <td className="px-5 py-4">

                        <div className="flex justify-end gap-2">

                          <button
                            type="button"
                            onClick={() =>
                              openEditForm(
                                courier
                              )
                            }
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                            title="Edit Courier"
                          >
                            <Edit3
                              size={
                                17
                              }
                            />
                          </button>

                          <button
                            type="button"
                            disabled={
                              processingId ===
                              courier._id
                            }
                            onClick={() =>
                              handleStatusChange(
                                courier
                              )
                            }
                            className={`min-w-24 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                              courier.isActive
                                ? "border border-red-200 bg-white text-red-600 hover:bg-red-50"
                                : "bg-green-600 text-white hover:bg-green-700"
                            }`}
                          >
                            {processingId ===
                            courier._id
                              ? "..."
                              : courier.isActive
                                ? "Deactivate"
                                : "Activate"}
                          </button>

                        </div>

                      </td>

                    </tr>
                  )
                )}

              </tbody>

            </table>

          </div>
        )}

      </div>

      {/* ================================================= */}
      {/* ADD / EDIT MODAL */}
      {/* ================================================= */}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm sm:p-5">

          <div className="max-h-[95vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-white shadow-2xl">

            {/* MODAL HEADER */}

            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-5 sm:px-7">

              <div>

                <h2 className="text-xl font-bold text-slate-900">

                  {editingCourier
                    ? "Edit Courier"
                    : "Add Courier"}

                </h2>

                <p className="mt-1 text-sm text-slate-500">

                  {editingCourier
                    ? `Update ${editingCourier.courierName}`
                    : "Create a new courier company."}

                </p>

              </div>

              <button
                type="button"
                onClick={
                  closeForm
                }
                disabled={
                  saving ||
                  uploadingLogo
                }
                className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <X
                  size={23}
                />
              </button>

            </div>

            {/* FORM */}

            <form
              onSubmit={
                handleSubmit
              }
              className="space-y-8 p-5 sm:p-7"
            >

              {/* ======================================= */}
              {/* LOGO */}
              {/* ======================================= */}

              <div>

                <SectionTitle>
                  Courier Logo
                </SectionTitle>

                <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-slate-50/50 p-5 sm:flex-row sm:items-center">

                  {/* PREVIEW */}

                  <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-white">

                    {logoPreview ? (
                      <img
                        src={
                          logoPreview
                        }
                        alt="Courier Logo Preview"
                        className="h-full w-full object-contain p-3"
                      />
                    ) : (
                      <Building2
                        size={
                          42
                        }
                        className="text-slate-300"
                      />
                    )}

                  </div>

                  {/* LOGO CONTROL */}

                  <div>

                    <p className="font-semibold text-slate-800">
                      Courier
                      Company Logo
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      This logo can
                      later be used
                      in booking,
                      reports and
                      courier
                      displays.
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-3">

                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100">

                        <ImagePlus
                          size={
                            18
                          }
                        />

                        {logoPreview
                          ? "Change Logo"
                          : "Select Logo"}

                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          onChange={
                            handleLogoChange
                          }
                          disabled={
                            saving ||
                            uploadingLogo
                          }
                          className="hidden"
                        />

                      </label>

                      {logoFile && (
                        <button
                          type="button"
                          onClick={
                            cancelSelectedLogo
                          }
                          disabled={
                            saving ||
                            uploadingLogo
                          }
                          className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2
                            size={
                              16
                            }
                          />

                          Cancel
                          Selected
                          Logo
                        </button>
                      )}

                    </div>

                    {logoFile && (
                      <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">

                        <p className="max-w-md truncate text-sm font-semibold text-blue-800">
                          {
                            logoFile.name
                          }
                        </p>

                        <p className="mt-1 text-xs text-blue-600">
                          {(
                            logoFile.size /
                            1024
                          ).toFixed(
                            1
                          )}{" "}
                          KB
                        </p>

                      </div>
                    )}

                    <p className="mt-3 text-xs text-slate-400">
                      JPG, JPEG,
                      PNG or WEBP.
                      Maximum size
                      5 MB.
                    </p>

                  </div>

                </div>

              </div>

              {/* ======================================= */}
              {/* BASIC DETAILS */}
              {/* ======================================= */}

              <FormSection title="Basic Details">

                <Input
                  label="Courier Code *"
                  name="courierCode"
                  value={
                    form.courierCode
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="BLUEDART"
                  maxLength={
                    50
                  }
                />

                <Input
                  label="Courier Name *"
                  name="courierName"
                  value={
                    form.courierName
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Blue Dart Express"
                  maxLength={
                    150
                  }
                />

                <Input
                  label="Short Name"
                  name="shortName"
                  value={
                    form.shortName
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="BDE"
                  maxLength={
                    50
                  }
                />

              </FormSection>

              {/* ======================================= */}
              {/* CONTACT DETAILS */}
              {/* ======================================= */}

              <FormSection title="Contact Details">

                <Input
                  label="Contact Person"
                  name="contactPerson"
                  value={
                    form.contactPerson
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Contact person name"
                />

                <Input
                  label="Mobile"
                  name="mobile"
                  value={
                    form.mobile
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="9876543210"
                  inputMode="numeric"
                  maxLength={
                    10
                  }
                />

                <Input
                  label="Alternate Mobile"
                  name="alternateMobile"
                  value={
                    form.alternateMobile
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="9876543210"
                  inputMode="numeric"
                  maxLength={
                    10
                  }
                />

                <Input
                  label="Email"
                  name="email"
                  type="email"
                  value={
                    form.email
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="contact@courier.com"
                />

              </FormSection>

              {/* ======================================= */}
              {/* ADDRESS */}
              {/* ======================================= */}

              <FormSection title="Address">

                <Input
                  label="Address Line 1"
                  name="addressLine1"
                  value={
                    form.addressLine1
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Building / Street"
                />

                <Input
                  label="Address Line 2"
                  name="addressLine2"
                  value={
                    form.addressLine2
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Area / Landmark"
                />

                <Input
                  label="City"
                  name="city"
                  value={
                    form.city
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Chennai"
                />

                <Input
                  label="State"
                  name="state"
                  value={
                    form.state
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Tamil Nadu"
                />

                <Input
                  label="Pincode"
                  name="pincode"
                  value={
                    form.pincode
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="600001"
                  inputMode="numeric"
                  maxLength={
                    6
                  }
                />

              </FormSection>

              {/* ======================================= */}
              {/* TAX DETAILS */}
              {/* ======================================= */}

              <FormSection title="Business / Tax Details">

                <Input
                  label="GST Number"
                  name="gstNumber"
                  value={
                    form.gstNumber
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="GSTIN"
                  maxLength={
                    15
                  }
                />

                <Input
                  label="PAN Number"
                  name="panNumber"
                  value={
                    form.panNumber
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="PAN"
                  maxLength={
                    10
                  }
                />

              </FormSection>

              {/* ======================================= */}
              {/* AWB CONFIGURATION */}
              {/* ======================================= */}

              <FormSection title="AWB Configuration">

                <Input
                  label="AWB Prefix"
                  name="awbPrefix"
                  value={
                    form.awbPrefix
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="BD"
                />

                <Input
                  label="AWB Number Length"
                  name="awbNumberLength"
                  type="number"
                  value={
                    form.awbNumberLength
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="11"
                  min="0"
                  max="50"
                />

                <Input
                  label="Tracking URL"
                  name="trackingUrl"
                  type="url"
                  value={
                    form.trackingUrl
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="https://..."
                />

              </FormSection>

              {/* ======================================= */}
              {/* ACTION BUTTONS */}
              {/* ======================================= */}

              <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-col-reverse justify-end gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:-mx-7 sm:-mb-7 sm:flex-row sm:px-7">

                <button
                  type="button"
                  onClick={
                    closeForm
                  }
                  disabled={
                    saving ||
                    uploadingLogo
                  }
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    saving ||
                    uploadingLogo
                  }
                  className="min-w-40 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploadingLogo
                    ? "Uploading Logo..."
                    : saving
                      ? "Saving..."
                      : editingCourier
                        ? "Update Courier"
                        : "Create Courier"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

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
          <Icon
            size={23}
          />
        </div>

      </div>

    </div>
  );
}

// =====================================================
// FORM SECTION
// =====================================================

function FormSection({
  title,
  children,
}) {
  return (
    <div>

      <SectionTitle>
        {title}
      </SectionTitle>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {children}
      </div>

    </div>
  );
}

// =====================================================
// SECTION TITLE
// =====================================================

function SectionTitle({
  children,
}) {
  return (
    <h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-bold uppercase tracking-wide text-slate-700">
      {children}
    </h3>
  );
}

// =====================================================
// INPUT
// =====================================================

function Input({
  label,
  ...props
}) {
  return (
    <div>

      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>

      <input
        {...props}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
      />

    </div>
  );
}