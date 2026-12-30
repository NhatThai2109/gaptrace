import { defineConfig } from "vite";

// Ship one ESM file. Node provides the built-ins. No workspace packages or
// registry access should be needed on a reviewer's machine.
export default defineConfig({
  ssr: { noExternal: true },
  build: { target: "es2023", license: { fileName: "licenses.txt" } },
});
