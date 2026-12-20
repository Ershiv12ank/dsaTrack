import { cpSync, mkdirSync, rmSync } from "node:fs";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

for (const file of ["index.html", "styles.css", "data.js", "roadmap.js", "app.js"]) {
  cpSync(file, `dist/${file}`);
}

await build({
  entryPoints: ["src/auth.js"],
  bundle: true,
  format: "iife",
  platform: "browser",
  minify: true,
  outfile: "dist/auth.js",
});
