import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    reporters: ["tree"],
    coverage: {
      provider: "v8",
      include: ["{app,features,lib,components}/**/*.{ts,tsx}"],
      exclude: ["lib/generated/**", "**/*.test.{ts,tsx}", "**/*.d.ts"],
      // Gate Fazy 1 (ARCHITECTURE.md §16). auth ma actions.ts jako plik, cart katalog actions/.
      thresholds: {
        lines: 60,
        "features/*/services/**": { lines: 80 },
        "features/*/{actions.ts,actions/**}": { lines: 80 },
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          // Formularze wypełniane przez userEvent trwają przy pełnym, równoległym przebiegu 4-6 s.
          testTimeout: 15_000,
          include: ["**/*.test.{ts,tsx}"],
          exclude: ["**/node_modules/**", "**/.next/**", "tests/integration/**", "tests/e2e/**"],
          setupFiles: ["./tests/setup.unit.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          environment: "node",
          // Wspólna baza: pliki liczące wiersze globalnie (cart-add: cart.count) wyścigają się z innymi plikami.
          fileParallelism: false,
          // Zdalna baza (Neon): transakcja zamówienia przy obciążeniu przekracza domyślne 5 s.
          testTimeout: 20_000,
          hookTimeout: 30_000,
          include: ["tests/integration/**/*.integration.test.ts"],
          setupFiles: ["./tests/setup.integration.ts"],
        },
      },
    ],
  },
})
