import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const plannerBase = "/college-planner/";

// Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
// @cloudflare/vite-plugin builds from this — wrangler.jsonc main alone is insufficient.
export default defineConfig({
  vite: { base: plannerBase },
  tanstackStart: {
    router: { basepath: plannerBase.slice(0, -1) },
    server: { entry: "server" },
  },
});
