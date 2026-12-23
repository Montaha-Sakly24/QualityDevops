import os from "os"
import jwt from "jsonwebtoken"
import mongoose, { Types } from "mongoose"
import { MongoMemoryServer } from "mongodb-memory-server-core"
import { User } from "../../src/models/user"
import { UserRole } from "../../src/models/enums"

let server: MongoMemoryServer | undefined

// Démarre une base MongoDB temporaire, de la même version que le service de mesure (web.mjs).
export async function startDatabase() {
  server = await MongoMemoryServer.create({ binary: { version: "7.0.28" } })
  // Le pilote MongoDB charge « os » par un import() dynamique, que Jest refuse : la connexion
  // échouait avec « Missing required sub-document 'driver' ». On lui fournit donc le module.
  await mongoose.connect(server.getUri(), { runtimeAdapters: { os } })
}

export async function clearDatabase() {
  await mongoose.connection.dropDatabase()
}

export async function stopDatabase() {
  await mongoose.disconnect()
  await server?.stop()
}

// Crée un utilisateur en base et un vrai jeton signé pour lui.
export async function createUser(role: UserRole = UserRole.ETUDIANT) {
  const user = await User.create({
    firstName: "Prénom",
    lastName: "Test",
    email: `${new Types.ObjectId()}@example.com`,
    password: "inutilise-dans-ce-test",
    role,
  })
  const token = jwt.sign(
    { id: user._id.toString(), email: user.email, role },
    process.env.JWT_SECRET!,
    { expiresIn: "5m" },
  )
  return { user, authorization: `Bearer ${token}` }
}
