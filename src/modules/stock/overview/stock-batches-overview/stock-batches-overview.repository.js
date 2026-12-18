import { countStockBatches } from "../../stock-batches/stock-batch.repository.js";

// Count every stock batch. StockBatch has no soft-delete or clinic/branch fields.
async function countAllStockBatches() {
  return countStockBatches({});
}

export { countAllStockBatches };
