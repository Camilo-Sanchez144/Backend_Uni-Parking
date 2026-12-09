import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
  test: {
    environment: "node",
    env: loadEnv("test", process.cwd(), ""),
    fileParallelism: false, // las pruebas con BD comparten datos: una a la vez
  },
}));
