import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-dom/client"],
          qrcode: ["qrcode"],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": process.env.BACKEND_URL || process.env.GATEWAY_URL || "http://127.0.0.1:8080",
    },
  },
});
