import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "gestao-app",
  plugins: [react()],
  // Expose only public Supabase URL/key variables to the browser bundle.
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  base: "/gestao-app-dist/",
  build: {
    outDir: "../gestao-app-dist",
    emptyOutDir: true
  }
});
