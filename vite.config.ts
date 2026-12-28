import { defineConfig } from "vite";
import { build } from "vite";
export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      input: ["popup.html", "options.html", "src/background.ts"],
      output: { entryFileNames: "[name].js" },
    },
  },
  plugins: [
    {
      name: "classic-content",
      apply: "build",
      async closeBundle() {
        await build({
          configFile: false,
          publicDir: false,
          build: {
            emptyOutDir: false,
            lib: {
              entry: "src/content.ts",
              name: "FontFixer",
              formats: ["iife"],
              fileName: () => "content.js",
            },
          },
        });
      },
    },
  ],
});
