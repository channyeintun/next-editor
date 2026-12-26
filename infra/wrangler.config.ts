import { defineWranglerConfig } from "wrangler/experimental-config";

// cf uses Wrangler to bundle the Worker. Build the SPA separately with
// bun run build. Avoid self-aliases here, which pull in larger CJS builds.
export default defineWranglerConfig({
  minify: true,
  uploadSourceMaps: true,
  assetsDirectory: "../dist",
  dev: { port: 8787 },
});
