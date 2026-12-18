import { Package } from "../../package.schema.js";

// Count packages grouped by active status in one aggregation.
// Package has no soft-delete or clinic/branch fields, so every document counts.
async function countPackagesByStatus() {
  const [result] = await Package.aggregate([
    {
      $group: {
        _id: null,
        totalPackages: { $sum: 1 },
        activePackages: {
          $sum: {
            $cond: [{ $eq: ["$isActive", true] }, 1, 0],
          },
        },
        inactivePackages: {
          $sum: {
            $cond: [{ $eq: ["$isActive", false] }, 1, 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalPackages: 1,
        activePackages: 1,
        inactivePackages: 1,
      },
    },
  ]);

  return (
    result ?? {
      totalPackages: 0,
      activePackages: 0,
      inactivePackages: 0,
    }
  );
}

export { countPackagesByStatus };
