import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  /*
   * Dev/preview server host access.
   *
   * Vite rejects requests whose Host header is not allowlisted (DNS-rebinding
   * protection), which blocked the hosted preview with HTTP 403. Bind to every
   * interface so the preview proxy can reach the server, and allowlist only the
   * exact preview hostname (port-stripped, as Vite compares the hostname only).
   * localhost and IP literals stay permitted by Vite's own rules.
   */
  server: {
    host: true,
    allowedHosts: ["5173-izigo7gdmv6q1cfw4u7bn.e2b.app"],
  },
  preview: {
    host: true,
    allowedHosts: ["5173-izigo7gdmv6q1cfw4u7bn.e2b.app"],
  },
});
