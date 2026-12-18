import { StockItem } from "../../stock-item/stock-item.schema.js";

// Count stock items grouped by active status in one aggregation.
// StockItem has no soft-delete or clinic/branch fields, so every document counts.
async function countStockItemsByStatus() {
  const [result] = await StockItem.aggregate([
    {
      $group: {
        _id: null,
        totalItems: { $sum: 1 },
        activeItems: {
          $sum: {
            $cond: [{ $eq: ["$isActive", true] }, 1, 0],
          },
        },
        inactiveItems: {
          $sum: {
            $cond: [{ $eq: ["$isActive", false] }, 1, 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalItems: 1,
        activeItems: 1,
        inactiveItems: 1,
      },
    },
  ]);

  return (
    result ?? {
      totalItems: 0,
      activeItems: 0,
      inactiveItems: 0,
    }
  );
}

export { countStockItemsByStatus };
