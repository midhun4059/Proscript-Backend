import "dotenv/config";
import crypto from "node:crypto";
import mongoose from "mongoose";

import { Prescription } from "../src/modules/prescriptions/prescription.schema.js";

async function backfillPrescriptionPublicIds() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("Connected to MongoDB");

    const cursor = Prescription.find({
      $or: [
        { publicId: { $exists: false } },
        { publicId: null },
        { publicId: "" },
      ],
    }).cursor();

    let updatedCount = 0;

    for await (const prescription of cursor) {
      await Prescription.updateOne(
        { _id: prescription._id },
        {
          $set: {
            publicId: `prs_${crypto.randomUUID()}`,
          },
        }
      );

      updatedCount += 1;
    }

    console.log(
      `Prescription publicId backfill completed. Updated ${updatedCount} prescription(s).`
    );
  } catch (error) {
    console.error("Prescription publicId backfill failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

backfillPrescriptionPublicIds();
