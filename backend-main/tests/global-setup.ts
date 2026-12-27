import { MongoBinary } from "mongodb-memory-server-core"

export const MONGODB_VERSION = "7.0.28"

// Exécuté une seule fois, avant tous les tests. Les fichiers de test tournent en parallèle : sans
// cette étape, ils téléchargent MongoDB en même temps et échouent parfois (« Cannot unlock file »).
export default async function globalSetup() {
  await MongoBinary.getPath({ version: MONGODB_VERSION })
}
