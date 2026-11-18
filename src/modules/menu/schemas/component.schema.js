
import mongoose from "mongoose";

const componentSchema = new mongoose.Schema(
  {
    moduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Module",
      required: true,
    },

    componentName: {
      type: String,
      required: true,
      trim: true,
    },

    componentKey: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    componentOrder: {
      type: Number,
      default: 1,
      min: 1,
    },
  },
  {
    timestamps: true,
  }
);

componentSchema.index(
  { moduleId: 1, componentKey: 1 },
  { unique: true }
);

componentSchema.index(
  { moduleId: 1, componentOrder: 1 },
  { unique: true }
);

const Component = mongoose.model(
  "Component",
  componentSchema
);

export { Component };
