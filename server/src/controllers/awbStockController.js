
import mongoose from "mongoose";
import CourierAWB from "../models/CourierAWB.js";

// =====================================================
// GET AWB STOCK SUMMARY
// GET /api/awb-stock/summary
// =====================================================

export const getAWBStockSummary = async (req, res) => {
  try {
    const summary = await CourierAWB.aggregate([
      {
        $group: {
          _id: {
            courier: "$courier",
            status: "$status",
          },
          count: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "couriers",
          localField: "_id.courier",
          foreignField: "_id",
          as: "courierDetails",
        },
      },
      {
        $unwind: {
          path: "$courierDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 0,
          courierId: "$_id.courier",
          courierName: {
            $ifNull: [
              "$courierDetails.courierName",
              "Unknown Courier",
            ],
          },
          status: "$_id.status",
          count: 1,
        },
      },
      {
        $sort: {
          courierName: 1,
          status: 1,
        },
      },
    ]);

    const totals = {
      total: 0,
      available: 0,
      allocated: 0,
      booked: 0,
      cancelled: 0,
      damaged: 0,
    };

    for (const item of summary) {
      totals.total += item.count;

      const key = String(item.status || "").toLowerCase();

      if (Object.prototype.hasOwnProperty.call(totals, key)) {
        totals[key] += item.count;
      }
    }

    return res.status(200).json({
      success: true,
      totals,
      summary,
    });
  } catch (error) {
    console.error("AWB Stock Summary Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch AWB stock summary.",
    });
  }
};

// =====================================================
// GET AVAILABLE AWBs
// GET /api/awb-stock/available
// =====================================================

export const getAvailableAWBs = async (req, res) => {
  try {
    const {
      courier,
      awbType,
      shipmentType,
      search,
      page = 1,
      limit = 50,
    } = req.query;

    const filter = {
      status: "AVAILABLE",
    };

    if (courier) {
      if (!mongoose.isValidObjectId(courier)) {
        return res.status(400).json({
          success: false,
          message: "Invalid courier ID.",
        });
      }

      filter.courier = courier;
    }

    if (awbType) {
      const type = String(awbType).toUpperCase();

      if (!["WALK_IN", "CREDIT", "BOTH"].includes(type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid AWB type.",
        });
      }

      filter.awbType = { $in: [type, "BOTH"] };
    }

    if (shipmentType) {
      const type = String(shipmentType).toUpperCase();

      if (
        !["DOCUMENT", "NON_DOCUMENT", "PARCEL", "ALL"].includes(
          type
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid shipment type.",
        });
      }

      filter.shipmentType = { $in: [type, "ALL"] };
    }

    if (search) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.awbNumber = {
        $regex: escaped,
        $options: "i",
      };
    }

    const pageNumber = Math.max(
      1,
      Number.parseInt(page, 10) || 1
    );

    const pageLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(limit, 10) || 50)
    );

    const [awbs, total] = await Promise.all([
      CourierAWB.find(filter)
        .populate("courier", "courierName")
        .sort({ createdAt: -1, _id: -1 })
        .skip((pageNumber - 1) * pageLimit)
        .limit(pageLimit),

      CourierAWB.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: pageNumber,
      totalPages: Math.ceil(total / pageLimit),
      awbs,
    });
  } catch (error) {
    console.error("Available AWB Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch available AWBs.",
    });
  }
};
