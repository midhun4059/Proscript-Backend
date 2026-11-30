import mongoose from "mongoose";

const medicineConsumableSchema = new mongoose.Schema(
  {
    stockItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StockItem",
      required: true,
    },

    quantityPerAdministration: {
      type: Number,
      required: true,
      min: 0.001,
    },
  },
  {
    _id: false,
  }
);

const medicineSchema = new mongoose.Schema(
  {
    medicineName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    medicineType: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    route: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    isAvailableInClinic: {
      type: Boolean,
      required: true,
      default: false,
    },

    stockItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StockItem",
      default: null,
    },

    consumables: {
      type: [medicineConsumableSchema],
      default: [],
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

medicineSchema.index({ medicineName: 1 });
medicineSchema.index({ medicineType: 1, isActive: 1 });
medicineSchema.index({ isAvailableInClinic: 1, isActive: 1 });
medicineSchema.index({ stockItemId: 1 });

const Medicine =
  mongoose.models.Medicine ||
  mongoose.model("Medicine", medicineSchema);

export { Medicine };