import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

// Configuration de Vitest, l'outil qui lance les tests du frontend (M10 et M15 du contrat de qualité).
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: {
    // jsdom simule un navigateur, sans l'ouvrir.
    environment: "jsdom",
    include: ["tests/**/*.test.tsx"],
    restoreMocks: true,
  },
})
