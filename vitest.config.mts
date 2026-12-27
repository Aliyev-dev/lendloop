import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname } },
  test: {
    // Convex functions run in an edge-like runtime with Web Crypto.
    environment: "edge-runtime",
    include: ["tests/**/*.test.ts"],
  },
});
