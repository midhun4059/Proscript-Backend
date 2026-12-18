import { countPackagesByStatus } from "./package-overview.repository.js";

// GET PACKAGE OVERVIEW
async function getPackageOverview() {
  return countPackagesByStatus();
}

export { getPackageOverview };
