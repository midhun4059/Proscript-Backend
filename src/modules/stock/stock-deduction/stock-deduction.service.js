import mongoose from "mongoose";

import { ApiError } from "../../../utils/apiError.js";
import { Medicine } from "../../medicines/medicine.schema.js";
import { StockBatch } from "../stock-batches/stock-batch.schema.js";
import { StockItem } from "../stock-item/stock-item.schema.js";

const QUANTITY_EPSILON = 1e-6;
const MAX_ADMINISTRATIONS_PER_DAY = 24;

// Keep stock quantities free of floating point noise (e.g. 0.30000000000000004).
function roundQuantity(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1e6) / 1e6;
}

function formatQuantity(value) {
  return roundQuantity(value).toLocaleString("en-IN", {
    maximumFractionDigits: 6,
  });
}

function parseQuantityToken(token) {
  if (token === null || token === undefined) return null;

  const text = String(token).trim().toLowerCase();

  if (!text) return null;

  const unicodeFractions = {
    "½": 0.5,
    "¼": 0.25,
    "¾": 0.75,
    "⅓": 1 / 3,
    "⅔": 2 / 3,
  };

  if (unicodeFractions[text] !== undefined) {
    return unicodeFractions[text];
  }

  const fraction = text.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);

  if (fraction) {
    const numerator = Number(fraction[1]);
    const denominator = Number(fraction[2]);

    if (denominator > 0) {
      return numerator / denominator;
    }

    return null;
  }

  const numeric = Number(text);

  return Number.isFinite(numeric) ? numeric : null;
}

// Interpret free-text prescription frequency as administrations per day.
// Supports slot notation (1-0-1, 1/2-1/2-1/2), common abbreviations (OD, BD,
// TDS, QID), interval notation (Q8H) and falls back to once daily.
function getAdministrationsPerDay(frequency) {
  if (typeof frequency !== "string") return 1;

  const raw = frequency.trim().toLowerCase();

  if (!raw) return 1;

  const slotToken = "[0-9]+(?:\\.[0-9]+)?(?:\\s*/\\s*[0-9]+(?:\\.[0-9]+)?)?|[½¼¾⅓⅔]";
  const slotRegex = new RegExp(`^${slotToken}$`);

  const slotParts = raw
    .split(/\s*[-–—+]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (slotParts.length >= 2 && slotParts.every((part) => slotRegex.test(part))) {
    const values = slotParts.map(parseQuantityToken);

    if (values.every((value) => value !== null)) {
      const total = values.reduce((sum, value) => sum + value, 0);

      if (total > 0) {
        return Math.min(total, MAX_ADMINISTRATIONS_PER_DAY);
      }
    }
  }

  if (slotRegex.test(raw)) {
    const value = parseQuantityToken(raw);

    if (value !== null && value > 0) {
      return Math.min(value, MAX_ADMINISTRATIONS_PER_DAY);
    }
  }

  const wordPatterns = [
    [/\b(?:once|daily|od|qd|hs|qhs|bedtime)\b/, 1],
    [/\b(?:twice|bd|bid)\b/, 2],
    [/\b(?:thrice|tds|tid)\b/, 3],
    [/\b(?:qid|qds|four\s+times)\b/, 4],
    [/\b(?:stat)\b/, 1],
  ];

  for (const [pattern, perDay] of wordPatterns) {
    if (pattern.test(raw)) {
      return perDay;
    }
  }

  const intervalMatch =
    raw.match(/\bq\s*(\d+(?:\.\d+)?)\s*h\b/) ||
    raw.match(/\bevery\s+(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);

  if (intervalMatch) {
    const hours = Number(intervalMatch[1]);

    if (hours > 0) {
      return Math.min(24 / hours, MAX_ADMINISTRATIONS_PER_DAY);
    }
  }

  const timesPerDayMatch = raw.match(
    /(\d+(?:\.\d+)?)\s*times?\s*(?:a|per|each)?\s*day/
  );

  if (timesPerDayMatch) {
    const times = Number(timesPerDayMatch[1]);

    if (times > 0) {
      return Math.min(times, MAX_ADMINISTRATIONS_PER_DAY);
    }
  }

  return 1;
}

const DOSE_PATTERN =
  "(\\d+(?:\\.\\d+)?(?:\\s*/\\s*\\d+(?:\\.\\d+)?)?|[½¼¾⅓⅔])\\s*" +
  "(micrograms?|mcg|µg|ug|milligrams?|mg|kilograms?|kg|grams?|gm|g|" +
  "millilit(?:er|re)s?|ml|cc|teaspoons?|tsp|tablespoons?|tbsp|" +
  "tablets?|tabs?|capsules?|caps?|vials?|ampoules?|ampules?|amps?|" +
  "bottles?|tubes?|rolls?|pieces?|pcs?|units?)(?![a-z])";

function getDoseUnitDescriptor(rawUnit) {
  const unit = String(rawUnit || "").trim().toLowerCase();

  if (!unit) return null;

  if (unit === "mg" || /^milligrams?$/.test(unit)) {
    return { kind: "mass", toGram: 0.001 };
  }

  if (unit === "mcg" || unit === "µg" || unit === "ug" || /^micrograms?$/.test(unit)) {
    return { kind: "mass", toGram: 0.000001 };
  }

  if (unit === "kg" || /^kilograms?$/.test(unit)) {
    return { kind: "mass", toGram: 1000 };
  }

  if (unit === "g" || unit === "gm" || /^grams?$/.test(unit)) {
    return { kind: "mass", toGram: 1 };
  }

  if (unit === "ml" || unit === "cc" || /^millilit(?:er|re)s?$/.test(unit)) {
    return { kind: "volume", toMl: 1 };
  }

  if (unit === "tsp" || /^teaspoons?$/.test(unit)) {
    return { kind: "volume", toMl: 5 };
  }

  if (unit === "tbsp" || /^tablespoons?$/.test(unit)) {
    return { kind: "volume", toMl: 15 };
  }

  if (/^(?:tablets?|tabs?)$/.test(unit)) {
    return { kind: "count", unit: "TABLET" };
  }

  if (/^(?:capsules?|caps?)$/.test(unit)) {
    return { kind: "count", unit: "CAPSULE" };
  }

  if (/^vials?$/.test(unit)) {
    return { kind: "count", unit: "VIAL" };
  }

  if (/^(?:ampoules?|ampules?|amps?)$/.test(unit)) {
    return { kind: "count", unit: "AMPOULE" };
  }

  if (/^bottles?$/.test(unit)) {
    return { kind: "count", unit: "BOTTLE" };
  }

  if (/^tubes?$/.test(unit)) {
    return { kind: "count", unit: "TUBE" };
  }

  if (/^rolls?$/.test(unit)) {
    return { kind: "count", unit: "ROLL" };
  }

  if (/^(?:pieces?|pcs?)$/.test(unit)) {
    return { kind: "count", unit: "PIECE" };
  }

  if (/^units?$/.test(unit)) {
    return { kind: "count", unit: "UNIT" };
  }

  return null;
}

function convertToBaseUnit(value, descriptor, baseUnit) {
  if (!descriptor) return null;

  if (descriptor.kind === "mass") {
    const grams = value * descriptor.toGram;

    if (baseUnit === "GRAM") return grams;
    if (baseUnit === "KG") return grams / 1000;

    return null;
  }

  if (descriptor.kind === "volume") {
    if (baseUnit === "ML") return value * descriptor.toMl;

    return null;
  }

  if (baseUnit === descriptor.unit) return value;

  if (
    (baseUnit === "PIECE" || baseUnit === "UNIT") &&
    (descriptor.unit === "PIECE" || descriptor.unit === "UNIT")
  ) {
    return value;
  }

  return null;
}

// Quantity of the linked medicine stock item consumed for one administration.
// Uses the numeric dose when its unit maps to the stock item base unit (for
// example "5 ml" for an ML item or "500 mg" for a GRAM item); otherwise one
// base unit is consumed per administration (e.g. one tablet or one vial).
function getMedicineQuantityPerAdministration(dose, baseUnit) {
  if (typeof dose !== "string") return 1;

  const text = dose.trim().toLowerCase();

  if (!text) return 1;

  let sawRecognizedUnit = false;

  for (const match of text.matchAll(new RegExp(DOSE_PATTERN, "gi"))) {
    const value = parseQuantityToken(match[1]);

    if (value === null || value <= 0) continue;

    const descriptor = getDoseUnitDescriptor(match[2]);

    if (!descriptor) continue;

    sawRecognizedUnit = true;

    const converted = convertToBaseUnit(value, descriptor, baseUnit);

    if (converted !== null && converted > 0) {
      return Math.max(roundQuantity(converted), QUANTITY_EPSILON);
    }
  }

  if (sawRecognizedUnit) return 1;

  const plainNumber = text.match(
    /^(\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?|[½¼¾⅓⅔])/
  );

  if (plainNumber) {
    const value = parseQuantityToken(plainNumber[1]);

    if (value !== null && value > 0) {
      return roundQuantity(value);
    }
  }

  return 1;
}

function addRequirement(requirements, stockItemId, quantity, stockItem) {
  if (!Number.isFinite(quantity) || quantity <= 0) return;

  const key = String(stockItemId);
  const existing = requirements.get(key);

  if (existing) {
    existing.quantity = roundQuantity(existing.quantity + quantity);
    return;
  }

  requirements.set(key, {
    stockItemId: new mongoose.Types.ObjectId(key),
    stockItem,
    quantity: roundQuantity(quantity),
  });
}

// Build per-stock-item quantities needed by the prescription's medicine rows.
// Rows come from both medications and supplements.
async function calculateRequirements(medicineRows, session) {
  const requirements = new Map();

  if (!Array.isArray(medicineRows) || medicineRows.length === 0) {
    return requirements;
  }

  const medicineIds = [
    ...new Set(
      medicineRows
        .map((row) => String(row.medicineId))
        .filter((id) => mongoose.isValidObjectId(id))
    ),
  ];

  if (medicineIds.length === 0) return requirements;

  const medicines = await Medicine.find({
    _id: { $in: medicineIds },
  })
    .session(session || null)
    .lean();

  const medicineMap = new Map(
    medicines.map((medicine) => [String(medicine._id), medicine])
  );

  const stockItemIds = new Set();

  for (const medicine of medicines) {
    if (
      medicine.isAvailableInClinic &&
      medicine.stockItemId &&
      mongoose.isValidObjectId(medicine.stockItemId)
    ) {
      stockItemIds.add(String(medicine.stockItemId));
    }

    if (!medicine.isAvailableInClinic) continue;

    for (const consumable of medicine.consumables || []) {
      if (
        consumable.stockItemId &&
        mongoose.isValidObjectId(consumable.stockItemId)
      ) {
        stockItemIds.add(String(consumable.stockItemId));
      }
    }
  }

  const stockItems =
    stockItemIds.size > 0
      ? await StockItem.find({ _id: { $in: [...stockItemIds] } })
          .select("itemName itemCode baseUnit itemCategory")
          .session(session || null)
          .lean()
      : [];

  const stockItemMap = new Map(
    stockItems.map((stockItem) => [String(stockItem._id), stockItem])
  );

  function getStockItem(stockItemId, medicineName) {
    const stockItem = stockItemMap.get(String(stockItemId));

    if (!stockItem) {
      throw new ApiError(
        400,
        `Linked stock item not found for medicine "${medicineName}".`
      );
    }

    return stockItem;
  }

  for (const row of medicineRows) {
    const medicine = medicineMap.get(String(row.medicineId));

    if (!medicine) continue;

    const administrationsPerDay = getAdministrationsPerDay(row.frequency);
    const durationDays = Number(row.durationDays);

    if (!Number.isFinite(durationDays) || durationDays <= 0) continue;

    const administrations = roundQuantity(
      administrationsPerDay * durationDays
    );

    if (administrations <= 0) continue;

    if (medicine.isAvailableInClinic && medicine.stockItemId) {
      const stockItem = getStockItem(
        medicine.stockItemId,
        medicine.medicineName
      );
      const quantityPerAdministration =
        getMedicineQuantityPerAdministration(row.dose, stockItem.baseUnit);

      addRequirement(
        requirements,
        stockItem._id,
        quantityPerAdministration * administrations,
        stockItem
      );
    }

    if (!medicine.isAvailableInClinic) continue;

    for (const consumable of medicine.consumables || []) {
      const quantityPerAdministration = Number(
        consumable.quantityPerAdministration
      );

      if (
        !Number.isFinite(quantityPerAdministration) ||
        quantityPerAdministration <= 0
      ) {
        continue;
      }

      const stockItem = getStockItem(
        consumable.stockItemId,
        medicine.medicineName
      );

      addRequirement(
        requirements,
        stockItem._id,
        quantityPerAdministration * administrations,
        stockItem
      );
    }
  }

  return requirements;
}

function buildSnapshot(requirements) {
  return [...requirements.values()]
    .filter((requirement) => requirement.quantity > QUANTITY_EPSILON)
    .sort((a, b) =>
      String(a.stockItemId).localeCompare(String(b.stockItemId))
    )
    .map((requirement) => ({
      stockItemId: requirement.stockItemId,
      quantity: roundQuantity(requirement.quantity),
    }));
}

function normalizeSnapshot(snapshot) {
  if (!Array.isArray(snapshot)) return [];

  return snapshot
    .map((entry) => {
      const stockItemId = entry?.stockItemId;
      const quantity = Number(entry?.quantity);

      if (
        !stockItemId ||
        !mongoose.isValidObjectId(stockItemId) ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        return null;
      }

      return {
        stockItemId: String(stockItemId),
        quantity: roundQuantity(quantity),
      };
    })
    .filter(Boolean);
}

// Deduct quantity from a stock item's batches in FEFO order (earliest expiry
// first). Throws when available stock is insufficient.
async function deductFromStockItem(
  stockItemId,
  quantity,
  stockItemName,
  session
) {
  const amount = roundQuantity(quantity);

  if (amount <= QUANTITY_EPSILON) return;

  const batches = await StockBatch.find({
    stockItemId,
    quantityAvailable: { $gt: 0 },
  })
    .session(session)
    .sort({ expiryDate: 1, createdAt: 1, _id: 1 });

  const totalAvailable = roundQuantity(
    batches.reduce(
      (sum, batch) => sum + Number(batch.quantityAvailable || 0),
      0
    )
  );

  if (totalAvailable + QUANTITY_EPSILON < amount) {
    throw new ApiError(
      400,
      `Insufficient stock for "${stockItemName}": required ${formatQuantity(
        amount
      )}, available ${formatQuantity(totalAvailable)}.`
    );
  }

  let remaining = amount;

  for (const batch of batches) {
    if (remaining <= QUANTITY_EPSILON) break;

    const available = Number(batch.quantityAvailable || 0);

    if (available <= QUANTITY_EPSILON) continue;

    const take = roundQuantity(Math.min(remaining, available));

    batch.quantityAvailable = roundQuantity(Math.max(0, available - take));
    await batch.save({ session });

    remaining = roundQuantity(remaining - take);
  }

  if (remaining > QUANTITY_EPSILON) {
    throw new ApiError(
      400,
      `Insufficient stock for "${stockItemName}": required ${formatQuantity(
        amount
      )}, available ${formatQuantity(totalAvailable)}.`
    );
  }
}

// Restore previously deducted quantity. Batches are topped up in reverse FEFO
// order without exceeding their purchased quantity, falling back to the
// latest-expiring batch if all batches are already back at purchased quantity.
async function restoreToStockItem(stockItemId, quantity, session) {
  const amount = roundQuantity(quantity);

  if (amount <= QUANTITY_EPSILON) return;

  const batches = await StockBatch.find({ stockItemId })
    .session(session)
    .sort({ expiryDate: -1, createdAt: -1, _id: -1 });

  if (batches.length === 0) {
    throw new ApiError(
      409,
      `Cannot restore stock for stock item ${stockItemId}: no stock batches found.`
    );
  }

  let remaining = amount;

  for (const batch of batches) {
    if (remaining <= QUANTITY_EPSILON) break;

    const available = Number(batch.quantityAvailable || 0);
    const purchased = Number(batch.quantityPurchased || 0);
    const capacity = Math.max(0, roundQuantity(purchased - available));

    if (capacity <= QUANTITY_EPSILON) continue;

    const add = roundQuantity(Math.min(remaining, capacity));

    batch.quantityAvailable = roundQuantity(available + add);
    await batch.save({ session });

    remaining = roundQuantity(remaining - add);
  }

  if (remaining > QUANTITY_EPSILON) {
    const latestBatch = batches[0];

    latestBatch.quantityAvailable = roundQuantity(
      Number(latestBatch.quantityAvailable || 0) + remaining
    );
    await latestBatch.save({ session });
  }
}

// Deduct all stock required by a newly finalized prescription and return the
// snapshot stored on the prescription for later edit/delete adjustments.
async function deductPrescriptionStock(medicineRows, session) {
  const requirements = await calculateRequirements(medicineRows, session);

  for (const requirement of requirements.values()) {
    if (requirement.quantity <= QUANTITY_EPSILON) continue;

    const stockItemName =
      requirement.stockItem?.itemName ||
      `Stock item ${requirement.stockItemId}`;

    await deductFromStockItem(
      requirement.stockItemId,
      requirement.quantity,
      stockItemName,
      session
    );
  }

  return buildSnapshot(requirements);
}

// Adjust stock from a previously deducted snapshot to the current medicine
// rows. Positive differences are deducted; negative differences are restored.
async function syncPrescriptionStock(
  previousSnapshot,
  medicineRows,
  session
) {
  const requirements = await calculateRequirements(medicineRows, session);
  const previous = new Map(
    normalizeSnapshot(previousSnapshot).map((entry) => [
      entry.stockItemId,
      entry.quantity,
    ])
  );

  const allStockItemIds = new Set([
    ...previous.keys(),
    ...requirements.keys(),
  ]);

  for (const stockItemId of allStockItemIds) {
    const previousQuantity = previous.get(stockItemId) || 0;
    const requirement = requirements.get(stockItemId);
    const nextQuantity = requirement?.quantity || 0;
    const delta = roundQuantity(nextQuantity - previousQuantity);

    if (delta > QUANTITY_EPSILON) {
      const stockItemName =
        requirement?.stockItem?.itemName || `Stock item ${stockItemId}`;

      await deductFromStockItem(
        stockItemId,
        delta,
        stockItemName,
        session
      );
    } else if (delta < -QUANTITY_EPSILON) {
      await restoreToStockItem(stockItemId, -delta, session);
    }
  }

  return buildSnapshot(requirements);
}

// Restore everything recorded in a snapshot (e.g. finalized prescription
// downgraded to draft or deleted).
async function restorePrescriptionStock(snapshot, session) {
  for (const entry of normalizeSnapshot(snapshot)) {
    await restoreToStockItem(entry.stockItemId, entry.quantity, session);
  }
}

export {
  deductPrescriptionStock,
  syncPrescriptionStock,
  restorePrescriptionStock,
  getAdministrationsPerDay,
  getMedicineQuantityPerAdministration,
};
