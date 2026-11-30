import mongoose from "mongoose";

const stockBatchSchema = new mongoose.Schema(
  {
    stockItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StockItem",
      required: true,
      immutable: true,
    },

    batchNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      immutable: true,
      maxlength: 100,
    },

    manufacturer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    manufactureDate: {
      type: Date,
      required: true,
    },

    expiryDate: {
      type: Date,
      required: true,
    },

    // Prices are stored per StockItem base unit.
    purchasePrice: {
      type: Number,
      required: true,
      min: 0,
    },

    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    // Number of packs received.
    receivedPackCount: {
      type: Number,
      required: true,
      min: 1,
    },

    // Example: STRIP, BOX, BOTTLE.
    packUnit: {
      type: String,
      required: true,
      enum: [
        "STRIP",
        "BOX",
        "BOTTLE",
        "VIAL",
        "AMPOULE",
        "TUBE",
        "ROLL",
        "PACK",
        "PIECE",
        "UNIT",
        "OTHER",
      ],
    },

    // Number of StockItem base units in one pack.
    unitsPerPack: {
      type: Number,
      required: true,
      min: 1,
    },

    // Calculated by backend.
    quantityPurchased: {
      type: Number,
      required: true,
      min: 1,
      immutable: true,
    },

    // Updated only by inventory operations.
    quantityAvailable: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);


// A manufacturer batch number must not be duplicated
// for the same stock item.
stockBatchSchema.index(
  {
    stockItemId: 1,
    batchNumber: 1,
  },
  {
    unique: true,
    name: "unique_stock_item_batch_number",
  }
);


// Useful for FEFO inventory queries.
stockBatchSchema.index({
  stockItemId: 1,
  expiryDate: 1,
  quantityAvailable: 1,
});

const StockBatch = mongoose.model(
  "StockBatch",
  stockBatchSchema
);

export { StockBatch };