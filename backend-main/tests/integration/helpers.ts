import os from "os"
import jwt from "jsonwebtoken"
import mongoose, { Types } from "mongoose"
import { MongoMemoryServer } from "mongodb-memory-server-core"
import { Project } from "../../src/models/project"
import { Sprint } from "../../src/models/sprint"
import { Task } from "../../src/models/task"
import { User } from "../../src/models/user"
import { UserStory } from "../../src/models/userStory"
import { UserRole } from "../../src/models/enums"
import { MONGODB_VERSION } from "../global-setup"

let server: MongoMemoryServer | undefined

// Démarre une base MongoDB temporaire, de la même version que le service de mesure (web.mjs).
export async function startDatabase() {
  server = await MongoMemoryServer.create({ binary: { version: MONGODB_VERSION } })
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

// Crée un projet complet : ses trois membres, un sprint, une user story et une tâche.
export async function createProjectTree() {
  const student = await createUser()
  const academic = await createUser(UserRole.ENCADRANT_UNIVERSITAIRE)
  const company = await createUser(UserRole.ENCADRANT_ENTREPRISE)
  const project = await Project.create({
    title: "PFE de test",
    startDate: new Date("2027-01-01"),
    endDate: new Date("2027-06-30"),
    student: student.user._id,
    academicSupervisor: academic.user._id,
    companySupervisor: company.user._id,
  })
  const sprint = await Sprint.create({
    projectId: project._id,
    title: "Sprint 1",
    startDate: new Date("2027-01-01"),
    endDate: new Date("2027-01-15"),
    order: 1,
  })
  const story = await UserStory.create({
    title: "Se connecter",
    sprintId: sprint._id,
  })
  const task = await Task.create({
    title: "Écrire le formulaire",
    userStoryId: story._id,
  })
  return { student, academic, company, project, sprint, story, task }
}
