import { defineConfig } from "vite";

export default defineConfig({
  // Pre-bundle Firebase up front so the dev server never has to re-optimise
  // it mid-load (which can leave the page stuck on "Loading…").
  optimizeDeps: {
    include: ["firebase/app", "firebase/auth", "firebase/firestore"],
  },
  build: {
    target: "es2022",
    sourcemap: true,
  },
});
