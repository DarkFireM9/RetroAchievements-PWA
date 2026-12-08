import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // El BFF corre aparte; en dev el front lo ve como mismo origen (sin CORS).
    proxy: { "/api": process.env.BFF_URL ?? "http://127.0.0.1:8787" },
  },
});
