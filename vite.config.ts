import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * Lets an open page ask whether the app has changed since it was loaded. It is
 * told only when it asks, so an update can't reload a page in the middle of a game.
 */
function version(): Plugin {
  let changed = Date.now();
  return {
    name: "chesstopia-version",
    apply: "serve",
    configureServer(server) {
      const root = server.config.root;
      const note = (file: string) => {
        if (file.startsWith(`${root}/src/`) || file.startsWith(`${root}/public/`))
          changed = Date.now();
      };
      for (const event of ["add", "change", "unlink"]) server.watcher.on(event, note);
      server.middlewares.use("/__version", (_, answer) => {
        answer.setHeader("Cache-Control", "no-store");
        answer.end(String(changed));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), version()],
  // New versions wait for a refresh. See version() above. Without `ws`, a page that is still
  // open from before a server restart would reload by itself too.
  server: { hmr: false, ws: false },
  build: { target: "es2022" },
});
