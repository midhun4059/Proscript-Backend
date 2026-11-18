
import mongoose from "mongoose";

const moduleSchema = new mongoose.Schema(
  {
    moduleName: {
      type: String,
      required: true,
      trim: true,
    },

    moduleKey: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    moduleUrl: {
      type: String,
      default: null,
      trim: true,
    },

    moduleIcon: {
      type: String,
      default: null,
    },

    menuType: {
      type: String,
      enum: ["primary", "secondary"],
      required: true,
      default: "primary",
    },

    parentModuleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Module",
      default: null,
    },

    moduleOrder: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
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

moduleSchema.index(
  { parentModuleId: 1, moduleOrder: 1 },
  { unique: true }
);

const Module = mongoose.model("Module", moduleSchema);

export { Module };
