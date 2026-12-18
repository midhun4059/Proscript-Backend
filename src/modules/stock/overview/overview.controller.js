import { getStockOverview } from "./overview.service.js";

import { sendSuccess } from "../../../utils/apiResponse.js";

// GET STOCK OVERVIEW
async function getStockOverviewController(request, response) {
  const overview = await getStockOverview();

  return sendSuccess(
    response,
    "Stock overview fetched successfully",
    overview,
    200
  );
}

export { getStockOverviewController };
