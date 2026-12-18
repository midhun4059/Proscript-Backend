import { countMedicinesByStatus } from "./medicine-overview.repository.js";

// GET MEDICINE OVERVIEW
async function getMedicineOverview() {
  return countMedicinesByStatus();
}

export { getMedicineOverview };
