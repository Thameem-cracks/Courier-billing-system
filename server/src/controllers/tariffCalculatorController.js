
import {
  calculateTariff,
} from "../services/walkInTariffService.js";

// =====================================================
// CALCULATE WALK-IN TARIFF
// POST /api/tariff-calculator/calculate
// =====================================================

export const calculateWalkInTariff = async (req, res) => {
  try {
    const result = await calculateTariff(req.body);

    return res.status(200).json({
      success: true,
      message: "Tariff calculated successfully.",
      ...result,
    });
  } catch (error) {
    console.error(
      "Tariff Calculator Error:",
      error.message
    );

    return res.status(error.status || 500).json({
      success: false,
      message:
        error.status
          ? error.message
          : "Unable to calculate tariff.",
    });
  }
};
