import { defineConfig } from "vite";

// Build the worker by itself until the first worksheet is ready.
export default defineConfig({
  build: {
    target: "es2023",
    lib: {
      entry: "src/worker.ts",
      formats: ["es"],
      fileName: () => "worker.js",
    },
  },
});
