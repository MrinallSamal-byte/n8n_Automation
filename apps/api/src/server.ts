import { buildApp } from "./app.js";
import { apiEnv } from "./env.js";

const app = await buildApp();

try {
  await app.listen({
    host: "0.0.0.0",
    port: apiEnv.API_PORT
  });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
