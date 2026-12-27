import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  // Include every font subset in the stylesheet. A key containing a new
  // script must never cause a font request after the files are selected.
  build: {
    license: { fileName: "licenses.txt" },
    target: "es2023",
    assetsInlineLimit: (path) => path.endsWith(".woff2"),
  },
});
