import { connectDB } from "./src/config/database.js";
import { env } from "./src/config/env.js";
import { app } from "./src/app.js";
import { ensureDefaultRoles } from "./src/modules/roles/role.service.js";

async function bootstrap() {
  await connectDB();
  await ensureDefaultRoles();

  app.listen(env.port, () => {
    console.log(`ProScript backend running on port ${env.port}`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
