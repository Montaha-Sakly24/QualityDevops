// Configuration de Jest, l'outil qui lance les tests (M9 et M10 du contrat de qualité).
module.exports = {
  // ts-jest permet à Jest de lire le TypeScript ; les types sont vérifiés au passage.
  preset: "ts-jest",
  testEnvironment: "node",
  // src/ doit figurer ici : sinon les fichiers jamais testés sont oubliés et la couverture est gonflée.
  roots: ["<rootDir>/src", "<rootDir>/tests"],
  // Exécuté une seule fois, au début : prépare MongoDB pour les tests d'intégration.
  globalSetup: "<rootDir>/tests/global-setup.ts",
  // Exécuté avant chaque fichier de test, donc avant le chargement de src/config/env.ts.
  setupFiles: ["<rootDir>/tests/setup-env.ts"],
  // Remet les vraies fonctions en place après chaque test.
  restoreMocks: true,
  // La couverture porte sur tout src/, même les fichiers qu'aucun test ne charge.
  collectCoverageFrom: ["src/**/*.ts"],
  coverageReporters: ["text-summary", "lcov", "json-summary"],
}
