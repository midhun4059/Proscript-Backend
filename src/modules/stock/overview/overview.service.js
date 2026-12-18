import { getStockItemsOverview } from "./stock-items-overview/stock-items-overview.service.js";
import { getStockBatchesOverview } from "./stock-batches-overview/stock-batches-overview.service.js";

// GET STOCK OVERVIEW
// Item and batch counts are independent, so fetch them concurrently.
async function getStockOverview() {
  const [itemsOverview, batchesOverview] = await Promise.all([
    getStockItemsOverview(),
    getStockBatchesOverview(),
  ]);

  return {
    ...itemsOverview,
    ...batchesOverview,
  };
}

export { getStockOverview };
