
import { upsertDefaultRole } from "./role.repository.js";

const DEFAULT_ROLES = [
  "Super Admin",
  "Doctor",
  "Front Office",
];

async function ensureDefaultRoles() {
  await Promise.all(
    DEFAULT_ROLES.map((roleName) =>
      upsertDefaultRole(roleName)
    )
  );
}

export { ensureDefaultRoles };
