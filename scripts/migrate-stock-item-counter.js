import "dotenv/config";
import mongoose from "mongoose";

async function migrateStockItemCounter() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("Connected to MongoDB");

    const db = mongoose.connection.db;

    // Existing StockItem counter collection.
    const oldCounterCollection = db.collection("stockitemcounters");

    // New shared counter collection.
    const sharedCounterCollection = db.collection("counters");

    // Read the existing StockItem counter.
    const oldCounter = await oldCounterCollection.findOne({
      _id: "stockItemCode",
    });

    if (!oldCounter) {
      console.log("No existing StockItem counter found.");

      return;
    }

    // Preserve the current sequence.
    // $max prevents overwriting a higher value if migration
    // has already been performed.
    await sharedCounterCollection.updateOne(
      { _id: "stockItemCode" },
      {
        $max: {
          sequence: oldCounter.sequence,
        },
      },
      { upsert: true }
    );

    // Verify the migrated counter.
    const migratedCounter =
      await sharedCounterCollection.findOne({
        _id: "stockItemCode",
      });

    console.log("StockItem counter migration completed.");

    console.log("Old counter:", oldCounter);
    console.log("Migrated counter:", migratedCounter);
  } catch (error) {
    console.error("Counter migration failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

migrateStockItemCounter();