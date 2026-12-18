import { countStockItemsByStatus } from "./stock-items-overview.repository.js";

// GET STOCK ITEMS OVERVIEW
async function getStockItemsOverview() {
  return countStockItemsByStatus();
}

export { getStockItemsOverview };
