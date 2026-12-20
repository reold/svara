import { defineConfig, loadEnv } from "vite";
import fs from "node:fs";
import path from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.BASE || "/";

  return {
    base: `${base}`,
    define: {
      __SW_BUILD__: JSON.stringify(String(Date.now())),
      __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    },
    plugins: [
      svelte(),
      VitePWA({
        manifest: {
          name: "Svara AMMP",
          short_name: "Svara",
          description: "An advanced mobile music player by Reold",
          theme_color: "#000000",
          background_color: "#000000",

          start_url: `${base}#dash`,
          scope: `${base}`,
          display: "standalone",
          icons: (() => {
            const dirs = ["windows11", "ios", "android"];
            const out: { src: string; sizes: string }[] = [];
            for (const d of dirs) {
              const dir = path.resolve(process.cwd(), "public", d);
              if (!fs.existsSync(dir)) continue;
              for (const f of fs.readdirSync(dir)) {
                if (!f.endsWith(".png")) continue;
                const buf = fs.readFileSync(path.join(dir, f));
                if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG")
                  continue;
                out.push({
                  src: `${d}/${f}`,
                  sizes: `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`,
                });
              }
            }
            return out;
          })(),

        },
        injectRegister: null,
        workbox: {
          cacheId: "svara-v14",
          globPatterns: ["**/*.{js,css,html,ico,png,svg,ttf}"],
          globIgnores: ["**/windows11/**", "**/android/**", "**/ios/**"],
          skipWaiting: false,
          clientsClaim: false,
          cleanupOutdatedCaches: true,
          importScripts: ["force-update.js"],
          runtimeCaching: [
            {
              urlPattern: ({ url }: any) =>
                url.origin === self.location.origin &&
                /\.(?:png|svg|ico|webp)$/i.test(url.pathname),
              handler: "NetworkFirst",
              options: {
                cacheName: "svara-images",
                networkTimeoutSeconds: 3,
                cacheableResponse: { statuses: [200] },
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 },
              },
            },
          ],
        },
        registerType: "prompt",
        strategies: "generateSW",
        devOptions: {
          enabled: false,
        },
      }),
    ],
    build: {
      outDir: env.DIR || "dist",
    },
  };
});
