import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "gestao-app",
  plugins: [react()],
  base: "/gestao-app-dist/",
  build: {
    outDir: "../gestao-app-dist",
    emptyOutDir: true
  }
});
