import { build } from "esbuild";
import { cpSync } from "node:fs";
cpSync("public", "dist", { recursive: true });
await build({
  entryPoints: ["src/app.js"],
  outdir: "dist",
  bundle: true,
  format: "esm",
  splitting: true,
  minify: true,
  loader: { ".woff2": "file", ".woff": "file" },
});
