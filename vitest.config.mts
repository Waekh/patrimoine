import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    coverage: {
      include: ["src/lib/finance/**", "src/lib/excel/read.ts", "src/lib/excel/diff.ts", "src/lib/portfolio/**"],
      // Les calculs financiers doivent être couverts intégralement : c'est là qu'une erreur coûte cher.
      thresholds: { "src/lib/finance/**": { statements: 100, branches: 100, functions: 100, lines: 100 } },
    },
  },
});
