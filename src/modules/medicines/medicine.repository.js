import mongoose from "mongoose";

import { Medicine } from "./medicine.schema.js";
import { StockItem } from "../stock/stock-item/stock-item.schema.js";

// Create medicine
async function createMedicine(data) {
  const medicine = await Medicine.create(data);

  return medicine;
}

// Get all medicines
async function findAllMedicines({
  search,
  medicineType,
  isActive,
  isAvailableInClinic,
  page,
  limit,
}) {
  const filter = {};

  if (search) {
    filter.medicineName = {
      $regex: search,
      $options: "i",
    };
  }

  if (medicineType) {
    filter.medicineType = medicineType;
  }

  if (typeof isActive === "boolean") {
    filter.isActive = isActive;
  }

  if (typeof isAvailableInClinic === "boolean") {
    filter.isAvailableInClinic = isAvailableInClinic;
  }

  const skip = (page - 1) * limit;

  const [medicines, totalItems] = await Promise.all([
    Medicine.find(filter)
      .populate("stockItemId", "itemCode itemName itemCategory baseUnit")
      .populate(
        "consumables.stockItemId",
        "itemCode itemName itemCategory baseUnit"
      )
      .sort({ medicineName: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Medicine.countDocuments(filter),
  ]);

  return {
    medicines,
    pagination: {
      totalItems,
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      pageSize: limit,
    },
  };
}

// Get medicine by ID
async function findMedicineById(medicineId) {
  return Medicine.findById(medicineId)
    .populate("stockItemId", "itemCode itemName itemCategory baseUnit")
    .populate(
      "consumables.stockItemId",
      "itemCode itemName itemCategory baseUnit"
    );
}

// Find medicine by ID without population
async function findMedicineDocumentById(medicineId) {
  return Medicine.findById(medicineId);
}

// Check whether a StockItem exists
async function findStockItemById(stockItemId) {
  if (!mongoose.isValidObjectId(stockItemId)) {
    return null;
  }

  return StockItem.findById(stockItemId).select(
    "itemName itemCategory isActive baseUnit"
  );
}

// Update medicine
async function updateMedicineById(medicineId, updateData) {
  return Medicine.findByIdAndUpdate(
    medicineId,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    }
  )
    .populate("stockItemId", "itemCode itemName itemCategory baseUnit")
    .populate(
      "consumables.stockItemId",
      "itemCode itemName itemCategory baseUnit"
    );
}

// Change medicine status
async function updateMedicineStatus(medicineId, isActive) {
  return Medicine.findByIdAndUpdate(
    medicineId,
    { $set: { isActive } },
    {
      new: true,
      runValidators: true,
    }
  );
}

export {
  createMedicine,
  findAllMedicines,
  findMedicineById,
  findMedicineDocumentById,
  findStockItemById,
  updateMedicineById,
  updateMedicineStatus,
};