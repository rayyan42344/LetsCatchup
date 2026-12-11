import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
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
        // The API and public cards always come from the network; the app shell works offline.
        navigateFallbackDenylist: [/^\/api\//, /^\/u\//],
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
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:8787", "/u": "http://127.0.0.1:8787" },
  },
});
