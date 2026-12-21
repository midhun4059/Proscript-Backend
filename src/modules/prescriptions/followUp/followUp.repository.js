import { FollowUp } from "./followUp.schema.js";

// Create follow-up
async function createFollowUp(followUpData, session) {
  const [followUp] = await FollowUp.create([followUpData], { session });

  return followUp;
}

// Find active follow-up document for transactional updates.
function findActiveFollowUpDocumentByPrescriptionId(
  prescriptionId,
  session
) {
  return FollowUp.findOne({
    prescriptionId,
    isDeleted: { $ne: true },
  }).session(session || null);
}

// Find active follow-up for read/response.
function findActiveFollowUpByPrescriptionId(prescriptionId) {
  return FollowUp.findOne({
    prescriptionId,
    isDeleted: { $ne: true },
  }).lean();
}

// Find active follow-ups for a page of prescriptions in one query.
function findActiveFollowUpsByPrescriptionIds(prescriptionIds) {
  if (!prescriptionIds.length) return Promise.resolve([]);

  return FollowUp.find({
    prescriptionId: { $in: prescriptionIds },
    isDeleted: { $ne: true },
  }).lean();
}

// Update active follow-up by ID.
function updateFollowUpById(followUpId, updateData, session) {
  return FollowUp.findOneAndUpdate(
    {
      _id: followUpId,
      isDeleted: { $ne: true },
    },
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
      session,
    }
  );
}

// Soft-delete one active follow-up.
function softDeleteFollowUpById(followUpId, deletedBy, session) {
  return FollowUp.findOneAndUpdate(
    {
      _id: followUpId,
      isDeleted: { $ne: true },
    },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    },
    {
      new: true,
      session,
    }
  );
}

// Soft-delete all active follow-ups for a prescription.
function softDeleteFollowUpsByPrescriptionId(
  prescriptionId,
  deletedBy,
  session
) {
  return FollowUp.updateMany(
    {
      prescriptionId,
      isDeleted: { $ne: true },
    },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    },
    {
      session,
    }
  );
}

// Prescription IDs that have an active follow-up in the given date range.
function findPrescriptionIdsByFollowUpDateRange(start, end) {
  return FollowUp.distinct("prescriptionId", {
    isDeleted: { $ne: true },
    followUpDate: {
      $gte: start,
      $lt: end,
    },
  });
}

export {
  createFollowUp,
  findActiveFollowUpDocumentByPrescriptionId,
  findActiveFollowUpByPrescriptionId,
  findActiveFollowUpsByPrescriptionIds,
  updateFollowUpById,
  softDeleteFollowUpById,
  softDeleteFollowUpsByPrescriptionId,
  findPrescriptionIdsByFollowUpDateRange,
};
