import { countAllStockBatches } from "./stock-batches-overview.repository.js";

// GET STOCK BATCHES OVERVIEW
async function getStockBatchesOverview() {
  return {
    totalBatches: await countAllStockBatches(),
  };
}

export { getStockBatchesOverview };
