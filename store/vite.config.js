import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served at /store/ behind the Magento nginx
export default defineConfig({
  base: "/store/",
  plugins: [react()],
  server: { proxy: { "/graphql": { target: process.env.MAGENTO_URL || "http://16.178.41.219", changeOrigin: true } } },
});
