// Variables d'environnement factices, réservées aux tests.
// Jest impose NODE_ENV=test, valeur que src/config/env.ts refuse : on la remplace ici,
// sans modifier le code de l'application. Aucune de ces valeurs n'est un vrai secret.
process.env.NODE_ENV = "development"
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/tests"
process.env.JWT_SECRET = "valeur-factice-pour-les-tests"
