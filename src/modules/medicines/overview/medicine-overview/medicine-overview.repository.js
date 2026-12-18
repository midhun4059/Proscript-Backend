import { Medicine } from "../../medicine.schema.js";

// Count medicines grouped by active/clinic status in one aggregation.
// Medicine has no soft-delete or clinic/branch fields, so every document counts.
async function countMedicinesByStatus() {
  const [result] = await Medicine.aggregate([
    {
      $group: {
        _id: null,
        totalMedicines: { $sum: 1 },
        activeMedicines: {
          $sum: {
            $cond: [{ $eq: ["$isActive", true] }, 1, 0],
          },
        },
        inactiveMedicines: {
          $sum: {
            $cond: [{ $eq: ["$isActive", false] }, 1, 0],
          },
        },
        inClinicMedicines: {
          $sum: {
            $cond: [{ $eq: ["$isAvailableInClinic", true] }, 1, 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalMedicines: 1,
        activeMedicines: 1,
        inactiveMedicines: 1,
        inClinicMedicines: 1,
      },
    },
  ]);

  return (
    result ?? {
      totalMedicines: 0,
      activeMedicines: 0,
      inactiveMedicines: 0,
      inClinicMedicines: 0,
    }
  );
}

export { countMedicinesByStatus };
