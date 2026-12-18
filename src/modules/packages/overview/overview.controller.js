import { getPackageOverview } from "./package-overview/package-overview.service.js";

import { sendSuccess } from "../../../utils/apiResponse.js";

// GET PACKAGE OVERVIEW
async function getPackageOverviewController(request, response) {
  const overview = await getPackageOverview();

  return sendSuccess(
    response,
    "Package overview fetched successfully",
    overview,
    200
  );
}

export { getPackageOverviewController };
