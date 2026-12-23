import jwt from "jsonwebtoken"
import { Types } from "mongoose"
import request from "supertest"
import app from "../../src/app"
import { TaskStatus } from "../../src/models/enums"
import { Meeting } from "../../src/models/meeting"
import { Project } from "../../src/models/project"
import { RefreshToken } from "../../src/models/refreshToken"
import { Sprint } from "../../src/models/sprint"
import { Task } from "../../src/models/task"
import { UserStory } from "../../src/models/userStory"
import { Validation } from "../../src/models/validation"
import {
  clearDatabase,
  createUser,
  startDatabase,
  stopDatabase,
} from "./helpers"

// Le premier lancement télécharge MongoDB : le délai est donc large.
beforeAll(startDatabase, 600_000)
afterEach(clearDatabase)
afterAll(stopDatabase)

const createProject = (student: Types.ObjectId) =>
  Project.create({
    title: "PFE de test",
    startDate: new Date("2027-01-01"),
    endDate: new Date("2027-06-30"),
    student,
  })

describe("Accès protégé", () => {
  it("refuse une route protégée sans jeton ou avec un faux jeton (401)", async () => {
    const forged = jwt.sign({ id: "x", role: "ETUDIANT" }, "mauvaise-cle")

    const withoutToken = await request(app).get("/api/dashboard/overview")
    const withForgedToken = await request(app)
      .get("/api/dashboard/overview")
      .set("Authorization", `Bearer ${forged}`)

    expect(withoutToken.status).toBe(401)
    expect(withForgedToken.status).toBe(401)
  })

  // Le frontend dépend de cette adresse et de cette réponse (services/api.ts).
  it("renouvelle la session sur /auth/refresh-token avec un jeton utilisable", async () => {
    const { user } = await createUser()
    await RefreshToken.create({
      token: "jeton-de-renouvellement",
      user: user._id,
      expiresAt: new Date(Date.now() + 60_000),
    })

    const renewed = await request(app)
      .post("/api/auth/refresh-token")
      .set("Cookie", "refreshToken=jeton-de-renouvellement")
    expect(renewed.status).toBe(200)

    const read = await request(app)
      .get("/api/meetings")
      .set("Authorization", `Bearer ${renewed.body.token}`)
    expect(read.status).toBe(200)
  })
})

describe("Réunions", () => {
  it("planifie une réunion, l'enregistre puis la relit par l'API", async () => {
    const { user, authorization } = await createUser()
    const project = await createProject(user._id)

    const created = await request(app)
      .post("/api/meetings")
      .set("Authorization", authorization)
      .send({
        projectId: project._id.toString(),
        title: "Point d'avancement",
        plannedDate: "2027-02-01T10:00:00.000Z",
        status: "PLANNED",
      })

    expect(created.status).toBe(201)
    expect(await Meeting.countDocuments({ projectId: project._id })).toBe(1)

    const read = await request(app)
      .get(`/api/meetings/${created.body.data._id}`)
      .set("Authorization", authorization)

    expect(read.status).toBe(200)
    expect(read.body.data).toMatchObject({
      title: "Point d'avancement",
      plannedDate: "2027-02-01T10:00:00.000Z",
      plannedBy: user._id.toString(),
    })
  })

  it("répond 400 si le projet n'existe pas", async () => {
    const { authorization } = await createUser()

    const response = await request(app)
      .post("/api/meetings")
      .set("Authorization", authorization)
      .send({
        projectId: new Types.ObjectId().toString(),
        title: "Réunion impossible",
        plannedDate: "2027-02-01T10:00:00.000Z",
        status: "PLANNED",
      })

    expect(response.status).toBe(400)
  })

  it("ne supprime une réunion que pour la personne qui l'a planifiée", async () => {
    const owner = await createUser()
    const stranger = await createUser()
    const project = await createProject(owner.user._id)
    const meeting = await Meeting.create({
      projectId: project._id,
      title: "À garder",
      plannedDate: new Date("2027-02-01"),
      status: "PLANNED",
      plannedBy: owner.user._id,
    })
    const remove = (authorization: string) =>
      request(app)
        .delete(`/api/meetings/${meeting._id}`)
        .set("Authorization", authorization)

    expect((await remove(stranger.authorization)).status).toBe(403)
    expect(await Meeting.countDocuments()).toBe(1)

    expect((await remove(owner.authorization)).status).toBe(200)
    expect(await Meeting.countDocuments()).toBe(0)
  })
})

describe("Rapport HTML global", () => {
  it("calcule les bons chiffres à partir des données en base", async () => {
    const { user, authorization } = await createUser()
    const project = await createProject(user._id)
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
    const task = (title: string, status: TaskStatus, estimatedHours: number) =>
      Task.create({ title, status, estimatedHours, userStoryId: story._id })
    const validated = await task("Terminée et validée", "DONE", 5)
    await task("Terminée, à valider", "DONE", 3)
    await task("À faire", "TODO", 2)
    await Validation.create({
      taskId: validated._id,
      validatorId: user._id,
      status: "VALIDATED",
    })

    const response = await request(app)
      .get(`/api/html-reports/projects/${project._id}/global-html-report`)
      .set("Authorization", authorization)

    expect(response.status).toBe(200)
    expect(response.body.data.statistics.global).toMatchObject({
      totalTasks: 3,
      doneTasks: 2,
      todoTasks: 1,
      progress: 67,
      validatedTasks: 1,
      pendingValidations: 1,
      validationProgress: 50,
      sprintsCount: 1,
      userStoriesCount: 1,
      totalEstimatedHours: 10,
      completedHours: 8,
    })
    expect(response.body.data.pendingValidations.tasks[0].taskTitle).toBe(
      "Terminée, à valider",
    )
  })
})
