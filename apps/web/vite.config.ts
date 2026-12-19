import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version takes over as soon as it is installed; src/lib/updates.ts registers the worker,
      // checks for new versions on open and on return to the screen, and reloads when it is safe.
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: ["icon.svg"],
      manifest: {
        name: "LetsCatchup",
        short_name: "LetsCatchup",
        description: "Swap business cards, remember every moment, and grow your local network.",
        theme_color: "#101010",
        background_color: "#FFFFFF",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        navigateFallback: "/index.html",
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // The API and public cards always come from the network; the app shell works offline.
        // /demo holds the demo video, which must load as a file, not as the app.
        navigateFallbackDenylist: [/^\/api\//, /^\/u\//, /^\/demo\//],
        runtimeCaching: [
          {
            // Photos only: voice and video stream with range requests, which a cache-first copy would break on iPhone.
            urlPattern: ({ url }) => url.pathname.startsWith("/api/media/p/"),
            handler: "CacheFirst",
            options: { cacheName: "media", expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
        ],
      },
    }),
  ],
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:8787", "/u": "http://127.0.0.1:8787" },
  },
});
