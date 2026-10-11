import User from "../models/User.js";

// =====================================================
// GET PENDING USERS
// GET /api/admin/users/pending
// SUPER_ADMIN / ADMIN
// =====================================================

export const getPendingUsers = async (
  req,
  res
) => {
  try {
    const users = await User.find({
      approvalStatus: "PENDING",
    })
      .select(
        "name email mobile role approvalStatus isActive createdAt"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error(
      "Get Pending Users Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to retrieve pending users.",
    });
  }
};

// =====================================================
// APPROVE USER
// PATCH /api/admin/users/:userId/approve
// SUPER_ADMIN / ADMIN
// =====================================================

export const approveUser = async (
  req,
  res
) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    const allowedRoles = [
      "ADMIN",
      "MANAGER",
      "BOOKING_USER",
      "BILLING_USER",
    ];

    if (
      !role ||
      !allowedRoles.includes(role)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please select a valid user role.",
      });
    }

    const user = await User.findById(
      userId
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Nobody can approve/promote another account
    // into SUPER_ADMIN using this API.
    if (user.role === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message:
          "Super Admin account cannot be modified from user approval.",
      });
    }

    if (
      user.approvalStatus === "APPROVED"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This user is already approved.",
      });
    }

    user.role = role;

    user.approvalStatus =
      "APPROVED";

    user.isActive = true;

    user.approvedBy =
      req.user._id;

    user.approvedAt =
      new Date();

    await user.save();

    return res.status(200).json({
      success: true,

      message:
        `${user.name} approved successfully.`,

      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        approvalStatus:
          user.approvalStatus,
        isActive:
          user.isActive,
        approvedAt:
          user.approvedAt,
      },
    });
  } catch (error) {
    console.error(
      "Approve User Error:",
      error
    );

    if (
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid user ID.",
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Unable to approve user.",
    });
  }
};

// =====================================================
// REJECT USER
// PATCH /api/admin/users/:userId/reject
// SUPER_ADMIN / ADMIN
// =====================================================

export const rejectUser = async (
  req,
  res
) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(
      userId
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message:
          "Super Admin account cannot be modified.",
      });
    }

    if (
      user.approvalStatus !== "PENDING"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Only pending users can be rejected.",
      });
    }

    user.approvalStatus =
      "REJECTED";

    user.isActive = false;

    user.approvedBy =
      req.user._id;

    user.approvedAt =
      new Date();

    await user.save();

    return res.status(200).json({
      success: true,
      message:
        `${user.name} registration rejected successfully.`,
    });
  } catch (error) {
    console.error(
      "Reject User Error:",
      error
    );

    if (
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid user ID.",
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Unable to reject user.",
    });
  }
};

// =====================================================
// GET ALL USERS
// GET /api/admin/users
// SUPER_ADMIN / ADMIN
// =====================================================

export const getAllUsers = async (req, res) => {
  try {
    const { search = "", role, status } = req.query;

    const query = {};

    // Search by name, email or mobile
    if (search.trim()) {
      const searchRegex = new RegExp(
        search.trim(),
        "i"
      );

      query.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { mobile: searchRegex },
      ];
    }

    // Role filter
    if (role && role !== "ALL") {
      query.role = role;
    }

    // Active status filter
    if (status === "ACTIVE") {
      query.isActive = true;
    }

    if (status === "INACTIVE") {
      query.isActive = false;
    }

    const users = await User.find(query)
      .select(
        [
          "name",
          "email",
          "mobile",
          "role",
          "approvalStatus",
          "isActive",
          "approvedBy",
          "approvedAt",
          "lastLoginAt",
          "lastLoginPlatform",
          "createdAt",
          "updatedAt",
        ].join(" ")
      )
      .populate(
        "approvedBy",
        "name email"
      )
      .sort({
        createdAt: -1,
      });

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error(
      "Get All Users Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to retrieve users.",
    });
  }
};

// =====================================================
// UPDATE USER ROLE
// PATCH /api/admin/users/:userId/role
// SUPER_ADMIN / ADMIN
// =====================================================

export const updateUserRole = async (
  req,
  res
) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    const allowedRoles = [
      "ADMIN",
      "MANAGER",
      "BOOKING_USER",
      "BILLING_USER",
    ];

    if (
      !role ||
      !allowedRoles.includes(role)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please select a valid role.",
      });
    }

    const user = await User.findById(
      userId
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message:
          "Super Admin role cannot be modified.",
      });
    }

    if (
      user.approvalStatus !== "APPROVED"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Only approved users can have their role changed.",
      });
    }

    user.role = role;

    await user.save();

    return res.status(200).json({
      success: true,
      message:
        `${user.name}'s role updated successfully.`,
      user: {
        id: user._id,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error(
      "Update User Role Error:",
      error
    );

    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Unable to update user role.",
    });
  }
};

// =====================================================
// UPDATE USER ACTIVE STATUS
// PATCH /api/admin/users/:userId/status
// SUPER_ADMIN / ADMIN
// =====================================================

export const updateUserStatus = async (
  req,
  res
) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message:
          "isActive must be true or false.",
      });
    }

    const user = await User.findById(
      userId
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message:
          "Super Admin account cannot be deactivated.",
      });
    }

    if (
      user.approvalStatus !== "APPROVED"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Only approved users can be activated or deactivated.",
      });
    }

    // Prevent admin from disabling own account
    if (
      user._id.toString() ===
        req.user._id.toString() &&
      isActive === false
    ) {
      return res.status(400).json({
        success: false,
        message:
          "You cannot deactivate your own account.",
      });
    }

    user.isActive = isActive;

    await user.save();

    return res.status(200).json({
      success: true,

      message: isActive
        ? `${user.name} activated successfully.`
        : `${user.name} deactivated successfully.`,

      user: {
        id: user._id,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error(
      "Update User Status Error:",
      error
    );

    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Unable to update user status.",
    });
  }
};