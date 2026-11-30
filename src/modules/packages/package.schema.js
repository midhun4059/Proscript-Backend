import mongoose from "mongoose";

const packageSchema = new mongoose.Schema(
  {
    packageCode: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
    },

    packageName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    medicineIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Medicine",
        required: true,
      },
    ],

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

packageSchema.index({ packageName: 1 });
packageSchema.index({ isActive: 1 });
packageSchema.index({ medicineIds: 1 });

const Package =
  mongoose.models.Package ||
  mongoose.model("Package", packageSchema);

export { Package };