import { defineConfig } from "vite";
import { ember } from "@nullvoxpopuli/ember-vite";
import { scopedCSS } from "ember-scoped-css/vite";

export default defineConfig({
  /**
   * GitHub Pages serves the app at /latency-tester/.
   * The deploy workflow sets BASE_PATH.
   */
  base: process.env.BASE_PATH ?? "/",
  plugins: [ember(), scopedCSS()],
});
