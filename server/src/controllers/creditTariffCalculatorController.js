
import mongoose from "mongoose";
import CreditClient from "../models/CreditClient.js";
import CreditClientTariff from "../models/CreditClientTariff.js";

const round2 = (number) =>
  Math.round((number + Number.EPSILON) * 100) / 100;

export const calculateCreditTariff = async (req, res) => {
  try {
    const {
      client,
      courier,
      destination,
      shipmentType,
      mode,
      shipmentWeight,
    } = req.body;

    if (
      !mongoose.isValidObjectId(client) ||
      !mongoose.isValidObjectId(courier)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid client and courier are required.",
      });
    }

    const weight = Number(shipmentWeight);

    if (!Number.isFinite(weight) || weight <= 0) {
      return res.status(400).json({
        success: false,
        message: "Shipment weight must be greater than zero.",
      });
    }

    const normalizedDestination = String(
      destination || ""
    ).trim().toUpperCase();

    const normalizedType = String(
      shipmentType || ""
    ).trim().toUpperCase();

    const normalizedMode = String(
      mode || ""
    ).trim().toUpperCase();

    if (
      !normalizedDestination ||
      !normalizedType ||
      !normalizedMode
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Destination, shipment type and mode are required.",
      });
    }

    const activeClient = await CreditClient.findOne({
      _id: client,
      status: "ACTIVE",
    }).lean();

    if (!activeClient) {
      return res.status(400).json({
        success: false,
        message: "Credit client is not active or does not exist.",
      });
    }

    // Select the configured base slab for this customer.
    // When weight exceeds the largest slab, additional
    // weight pricing is calculated from that slab.
    const tariffs = await CreditClientTariff.find({
      client,
      courier,
      destination: normalizedDestination,
      shipmentType: normalizedType,
      mode: normalizedMode,
      status: "ACTIVE",
    })
      .sort({ maxWeight: 1, minWeight: 1 })
      .lean();

    if (tariffs.length === 0) {
      return res.status(404).json({
        success: false,
        message:
          "No active client tariff found for this combination.",
      });
    }

    let selectedTariff = tariffs.find(
      (tariff) =>
        weight >= tariff.minWeight &&
        weight <= tariff.maxWeight
    );

    if (!selectedTariff) {
      const largestSlab = tariffs.reduce((largest, tariff) =>
        tariff.maxWeight > largest.maxWeight ? tariff : largest
      );

      if (weight > largestSlab.maxWeight) {
        selectedTariff = largestSlab;
      } else {
        return res.status(404).json({
          success: false,
          message:
            "No tariff slab covers this shipment weight.",
        });
      }
    }

    const baseRate = Number(selectedTariff.rate);

    const extraWeight = Math.max(
      0,
      weight - Number(selectedTariff.maxWeight)
    );

    const additionalWeight = Number(
      selectedTariff.additionalWeight || 0
    );

    const additionalRate = Number(
      selectedTariff.additionalRate || 0
    );

    if (extraWeight > 0 && additionalWeight <= 0) {
      return res.status(400).json({
        success: false,
        message:
          "Additional weight pricing is not configured for this tariff.",
      });
    }

    const additionalUnits =
      extraWeight > 0
        ? Math.ceil(extraWeight / additionalWeight)
        : 0;

    const additionalAmount =
      additionalUnits * additionalRate;

    const freight = round2(baseRate + additionalAmount);

    const fuelSurchargePercent = Number(
      selectedTariff.fuelSurchargePercent || 0
    );

    const fuelSurcharge = round2(
      (freight * fuelSurchargePercent) / 100
    );

    const taxableAmount = round2(
      freight + fuelSurcharge
    );

    const gstPercent = Number(
      selectedTariff.gstPercent || 0
    );

    const gstAmount = round2(
      (taxableAmount * gstPercent) / 100
    );

    const totalAmount = round2(
      taxableAmount + gstAmount
    );

    return res.json({
      success: true,
      message: "Credit tariff calculated successfully.",
      tariff: {
        _id: selectedTariff._id,
        destination: selectedTariff.destination,
        shipmentType: selectedTariff.shipmentType,
        mode: selectedTariff.mode,
        minWeight: selectedTariff.minWeight,
        maxWeight: selectedTariff.maxWeight,
        rate: selectedTariff.rate,
      },
      charges: {
        shipmentWeight: weight,
        baseRate,
        additionalUnits,
        additionalAmount: round2(additionalAmount),
        freight,
        fuelSurchargePercent,
        fuelSurcharge,
        taxableAmount,
        gstPercent,
        gstAmount,
        totalAmount,
      },
    });
  } catch (error) {
    console.error("Credit tariff calculation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to calculate credit tariff.",
    });
  }
};
