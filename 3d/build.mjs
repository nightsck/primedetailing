// Bündelt three.js + Hero-Szenen nach src/assets/3d/ (kein CDN).
// Code-Splitting: hero.js ist winzig, die Szenen werden erst bei Bedarf nachgeladen.
import { build } from "esbuild";

await build({
  entryPoints: { hero: "3d/hero.js" },
  bundle: true,
  splitting: true,
  format: "esm",
  minify: true,
  target: "es2020",
  outdir: "src/assets/3d",
  chunkNames: "[name]-[hash]",
  legalComments: "none",
  logLevel: "info",
});
