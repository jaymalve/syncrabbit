import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: ["src/index.ts"],
    format: ["cjs", "esm"],
    dts: true,
    sourcemap: true,
    clean: true,
    external: ["react", "@syncrabbit/react"],
    banner: { js: '"use client";' },
  },
  {
    entry: ["src/server.ts"],
    format: ["cjs", "esm"],
    dts: true,
    sourcemap: true,
    external: ["@syncrabbit/node"],
  },
]);
