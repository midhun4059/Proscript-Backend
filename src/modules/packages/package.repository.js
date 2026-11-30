import { Package } from "./package.schema.js";
import { Medicine } from "../medicines/medicine.schema.js";
import { getNextSequence } from "../../utils/counter.utils.js";

// Generate package code
async function generatePackageCode() {
  const sequence = await getNextSequence("packageCode");

  return `PKG-${String(sequence).padStart(6, "0")}`;
}

// Create package
async function createPackage(data) {
  const packageCode = await generatePackageCode();

  const newPackage = await Package.create({
    ...data,
    packageCode,
  });

  return newPackage;
}

// Get all packages
async function findAllPackages({
  search,
  isActive,
  page,
  limit,
}) {
  const filter = {};

  if (search) {
    filter.$or = [
      {
        packageName: {
          $regex: search,
          $options: "i",
        },
      },
      {
        packageCode: {
          $regex: search,
          $options: "i",
        },
      },
    ];
  }

  if (typeof isActive === "boolean") {
    filter.isActive = isActive;
  }

  const skip = (page - 1) * limit;

  const [packages, totalItems] = await Promise.all([
    Package.find(filter)
      .populate(
        "medicineIds",
        "medicineName medicineType route isAvailableInClinic isActive"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Package.countDocuments(filter),
  ]);

  return {
    packages,
    pagination: {
      totalItems,
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      pageSize: limit,
    },
  };
}

// Get package by ID
async function findPackageById(packageId) {
  return Package.findById(packageId).populate(
    "medicineIds",
    "medicineName medicineType route isAvailableInClinic isActive"
  );
}

// Get package document without population
async function findPackageDocumentById(packageId) {
  return Package.findById(packageId);
}

// Find medicines by IDs
async function findMedicinesByIds(medicineIds) {
  return Medicine.find({
    _id: { $in: medicineIds },
  }).select("_id medicineName isActive");
}

// Update package
async function updatePackageById(packageId, updateData) {
  return Package.findByIdAndUpdate(
    packageId,
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    }
  ).populate(
    "medicineIds",
    "medicineName medicineType route isAvailableInClinic isActive"
  );
}

// Update package status
async function updatePackageStatus(packageId, isActive) {
  return Package.findByIdAndUpdate(
    packageId,
    {
      $set: { isActive },
    },
    {
      new: true,
      runValidators: true,
    }
  ).populate(
    "medicineIds",
    "medicineName medicineType route isAvailableInClinic isActive"
  );
}

export {
  createPackage,
  findAllPackages,
  findPackageById,
  findPackageDocumentById,
  findMedicinesByIds,
  updatePackageById,
  updatePackageStatus,
};