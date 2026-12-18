import { getMedicineOverview } from "./medicine-overview/medicine-overview.service.js";

import { sendSuccess } from "../../../utils/apiResponse.js";

// GET MEDICINE OVERVIEW
async function getMedicineOverviewController(request, response) {
  const overview = await getMedicineOverview();

  return sendSuccess(
    response,
    "Medicine overview fetched successfully",
    overview,
    200
  );
}

export { getMedicineOverviewController };
