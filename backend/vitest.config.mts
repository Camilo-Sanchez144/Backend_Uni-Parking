import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
  test: {
    environment: "node",
    // Solo las pruebas en TypeScript de src. Sin esto, vitest también ejecuta los
    // .test.js compilados que quedan en dist/ y falla al importar "vitest" desde CommonJS.
    include: ["src/**/*.test.ts"],
    env: loadEnv("test", process.cwd(), ""),
    fileParallelism: false, // las pruebas con BD comparten datos: una a la vez
  },
}));
