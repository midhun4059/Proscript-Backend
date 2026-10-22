import { createRole, findRoleByName } from "./role.repository.js";

// Default roles that should exist in the system
const DEFAULT_ROLES = ["Super Admin", "Doctor", "Front Office"];

async function ensureDefaultRoles() {
  const existingRoles = await Promise.all(
    DEFAULT_ROLES.map((roleName) => findRoleByName(roleName)),
  );

  const missingRoles = DEFAULT_ROLES.filter(
    (roleName, index) => !existingRoles[index],
  );

  if (!missingRoles.length) {
    return;
  }

  await Promise.all(
    missingRoles.map((roleName) =>
      createRole({
        roleName,
        defaultPageModuleId: null,
      }),
    ),
  );
}

export { ensureDefaultRoles };
