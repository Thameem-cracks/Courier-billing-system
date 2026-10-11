
import CreditClientTariff from "../models/CreditClientTariff.js";

const normalize = (value) =>
  String(value || "").trim().toUpperCase();

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const getCreditBookingCharges = async ({
  client,
  courier,
  destination,
  shipmentType,
  mode,
  shipmentWeight,
  session,
}) => {
  const weight = Number(shipmentWeight);

  if (!Number.isFinite(weight) || weight <= 0) {
    throw Object.assign(
      new Error("Shipment weight must be greater than zero."),
      { statusCode: 400 }
    );
  }

  const query = CreditClientTariff.find({
    client,
    courier,
    destination: normalize(destination),
    shipmentType: normalize(shipmentType),
    mode: normalize(mode),
    status: "ACTIVE",
  }).sort({ minWeight: 1 });

  if (session) query.session(session);

  const tariffs = await query.lean();

  if (!tariffs.length) {
    throw Object.assign(
      new Error("No active tariff found for this shipment."),
      { statusCode: 400 }
    );
  }

  // Prefer a slab containing the requested weight.
  let tariff = tariffs.find(
    (t) =>
      weight >= Number(t.minWeight) &&
      weight <= Number(t.maxWeight)
  );

  // Above the largest slab, use its additional-weight rules.
  if (!tariff) {
    const eligible = tariffs
      .filter((t) => weight > Number(t.maxWeight))
      .sort((a, b) => Number(b.maxWeight) - Number(a.maxWeight));

    tariff = eligible[0];
  }

  if (!tariff) {
    throw Object.assign(
      new Error("No matching tariff slab for this weight."),
      { statusCode: 400 }
    );
  }

  const baseRate = Number(tariff.rate);
  const additionalWeight = Number(tariff.additionalWeight || 0);
  const additionalRate = Number(tariff.additionalRate || 0);

  if (
    !Number.isFinite(baseRate) ||
    baseRate < 0 ||
    !Number.isFinite(additionalWeight) ||
    !Number.isFinite(additionalRate) ||
    additionalRate < 0
  ) {
    throw Object.assign(
      new Error("Invalid tariff configuration."),
      { statusCode: 400 }
    );
  }

  const excessWeight = Math.max(
    0,
    weight - Number(tariff.maxWeight)
  );

  if (excessWeight > 0 && additionalWeight <= 0) {
    throw Object.assign(
      new Error("Additional weight slab is not configured."),
      { statusCode: 400 }
    );
  }

  const additionalUnits =
    excessWeight > 0
      ? Math.ceil(excessWeight / additionalWeight)
      : 0;

  const additionalAmount = round2(
    additionalUnits * additionalRate
  );

  const freight = round2(baseRate + additionalAmount);

  const fuelSurchargePercent = Number(
    tariff.fuelSurchargePercent || 0
  );

  const gstPercent = Number(tariff.gstPercent || 0);

  if (
    !Number.isFinite(fuelSurchargePercent) ||
    fuelSurchargePercent < 0 ||
    !Number.isFinite(gstPercent) ||
    gstPercent < 0
  ) {
    throw Object.assign(
      new Error("Invalid fuel surcharge or GST percentage."),
      { statusCode: 400 }
    );
  }

  const fuelSurcharge = round2(
    (freight * fuelSurchargePercent) / 100
  );

  const taxableAmount = round2(freight + fuelSurcharge);
  const gstAmount = round2(
    (taxableAmount * gstPercent) / 100
  );

  return {
    tariffId: tariff._id,
    charges: {
      baseRate,
      additionalUnits,
      additionalAmount,
      freight,
      fuelSurchargePercent,
      fuelSurcharge,
      taxableAmount,
      gstPercent,
      gstAmount,
      totalAmount: round2(taxableAmount + gstAmount),
    },
  };
};
