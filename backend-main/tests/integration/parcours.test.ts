import { Types } from "mongoose"
import request from "supertest"
import app from "../../src/app"
import { UserRole } from "../../src/models/enums"
import { Project } from "../../src/models/project"
import { ReportVersion } from "../../src/models/reportVersion"
import { Task } from "../../src/models/task"
import { User } from "../../src/models/user"
import {
  clearDatabase,
  createProjectTree,
  createUser,
  startDatabase,
  stopDatabase,
} from "./helpers"

beforeAll(startDatabase, 600_000)
afterEach(clearDatabase)
afterAll(stopDatabase)

// Prépare les appels d'une personne connectée.
const as = ({ authorization }: { authorization: string }) => ({
  get: (path: string) => request(app).get(path).set("Authorization", authorization),
  post: (path: string, body: object) =>
    request(app).post(path).set("Authorization", authorization).send(body),
  put: (path: string, body: object) =>
    request(app).put(path).set("Authorization", authorization).send(body),
  patch: (path: string, body: object = {}) =>
    request(app).patch(path).set("Authorization", authorization).send(body),
  delete: (path: string) =>
    request(app).delete(path).set("Authorization", authorization),
})

describe("Compte", () => {
  const account = {
    firstName: "Prénom",
    lastName: "Test",
    email: "compte@example.com",
    password: "motdepasse-de-test",
    role: "ETUDIANT",
  }

  it("crée un compte, le connecte et ne renvoie jamais le mot de passe", async () => {
    const created = await request(app).post("/api/auth/signup").send(account)
    const login = await request(app).post("/api/auth/login").send(account)

    expect(created.status).toBe(201)
    expect(created.body.password).toBeUndefined()
    expect(login.status).toBe(200)
    expect(login.body.user.password).toBeUndefined()
    expect(login.headers["set-cookie"][0]).toMatch(/refreshToken=.*HttpOnly/)
    // Le mot de passe est chiffré en base.
    const saved = await User.findOne({ email: account.email })
    expect(saved?.password).not.toBe(account.password)
  })

  it("refuse un e-mail déjà utilisé et un mauvais mot de passe", async () => {
    await request(app).post("/api/auth/signup").send(account)

    const duplicate = await request(app).post("/api/auth/signup").send(account)
    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ ...account, password: "autre" })
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ ...account, email: "inconnu@example.com" })

    expect(duplicate.status).toBe(400)
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
  })

  it("retrouve une personne par son e-mail, sans son mot de passe", async () => {
    const { user, authorization } = await createUser()
    const found = await as({ authorization }).get(
      `/api/auth/users/by-email/${user.email}`,
    )

    expect(found.body.data.email).toBe(user.email)
    expect(found.body.data.password).toBeUndefined()
  })
})

describe("Projet", () => {
  it("crée, modifie, archive puis supprime un projet", async () => {
    const student = as(await createUser())
    const academic = await createUser(UserRole.ENCADRANT_UNIVERSITAIRE)
    const company = await createUser(UserRole.ENCADRANT_ENTREPRISE)
    const body = {
      title: "Suivi de PFE",
      description: "Projet de test",
      academicSupervisor: academic.user.id,
      companySupervisor: company.user.id,
      startDate: "2027-01-01T00:00:00.000Z",
      endDate: "2027-06-30T00:00:00.000Z",
    }

    const created = await student.post("/api/projects", body)
    expect(created.status).toBe(201)
    const path = `/api/projects/${created.body.data._id}`

    // Un étudiant n'a qu'un projet actif.
    expect((await student.post("/api/projects", body)).status).toBe(400)
    for (const member of [student, as(academic), as(company)]) {
      expect((await member.get(path)).body.data.title).toBe("Suivi de PFE")
      expect((await member.get("/api/projects")).body.data).toHaveLength(1)
      expect((await member.get("/api/projects/my-project")).status).toBe(200)
    }

    const renamed = await student.put(path, { title: "Nouveau titre" })
    expect(renamed.body.data.title).toBe("Nouveau titre")
    const archived = await student.patch(`${path}/archive`)
    expect(archived.body.data.state).toBe("ARCHIVED")
    expect((await student.delete(path)).status).toBe(200)
    expect(await Project.countDocuments()).toBe(0)
  })

  it("refuse un mauvais encadrant ou une date de fin avant le début", async () => {
    const student = as(await createUser())
    const academic = await createUser(UserRole.ENCADRANT_UNIVERSITAIRE)
    const company = await createUser(UserRole.ENCADRANT_ENTREPRISE)
    const body = {
      title: "PFE",
      description: "Projet de test",
      academicSupervisor: academic.user.id,
      companySupervisor: company.user.id,
      startDate: "2027-06-30T00:00:00.000Z",
      endDate: "2027-01-01T00:00:00.000Z",
    }

    const dates = await student.post("/api/projects", body)
    const supervisor = await student.post("/api/projects", {
      ...body,
      academicSupervisor: company.user.id,
    })

    expect([dates.status, supervisor.status]).toEqual([400, 400])
    expect(await Project.countDocuments()).toBe(0)
  })
})

describe("Sprint et user story", () => {
  it("crée, lit, modifie et supprime un sprint", async () => {
    const { student: owner, project } = await createProjectTree()
    const student = as(owner)
    const body = {
      title: "Sprint 2",
      startDate: "2027-01-16T00:00:00.000Z",
      endDate: "2027-01-30T00:00:00.000Z",
      order: 2,
      projectId: project.id,
    }

    const created = await student.post("/api/sprints", body)
    expect(created.status).toBe(201)
    const path = `/api/sprints/${created.body.data._id}`

    expect((await student.post("/api/sprints", body)).status).toBe(400)
    expect((await student.put(path, { order: 1 })).status).toBe(400)
    const updated = await student.put(path, { status: "IN_PROGRESS" })
    expect(updated.body.data.status).toBe("IN_PROGRESS")
    expect((await student.get(path)).body.data.title).toBe("Sprint 2")
    const list = await student.get(`/api/sprints/project/${project.id}`)
    expect(list.body.data.map((s: any) => s.order)).toEqual([1, 2])
    expect((await student.delete(path)).status).toBe(200)
    expect((await student.get(path)).status).toBe(404)
  })

  it("crée, lit, modifie et supprime une user story", async () => {
    const { student: owner, sprint } = await createProjectTree()
    const student = as(owner)

    const created = await student.post("/api/user-stories", {
      title: "Planifier une réunion",
      priority: 3,
      sprintId: sprint.id,
    })
    expect(created.status).toBe(201)
    const path = `/api/user-stories/${created.body.data._id}`

    const updated = await student.put(path, { priority: 5 })
    expect(updated.body.data.priority).toBe(5)
    expect((await student.get(path)).body.data.title).toBe("Planifier une réunion")
    const list = await student.get(`/api/user-stories?sprintId=${sprint.id}`)
    expect(list.body.data).toHaveLength(2)
    expect((await student.get("/api/user-stories")).status).toBe(400)
    expect((await student.delete(path)).status).toBe(200)
  })
})

describe("Tâche, historique et validation", () => {
  it("suit une tâche de sa création à sa validation par l'encadrant", async () => {
    const tree = await createProjectTree()
    const student = as(tree.student)
    const academic = as(tree.academic)

    const created = await student.post("/api/tasks", {
      title: "Tester l'API",
      userStoryId: tree.story.id,
      estimatedHours: 4,
      assignedId: tree.academic.user.id,
    })
    expect(created.status).toBe(201)
    const id = created.body.data._id
    const validation = { taskId: id, status: "VALIDATED", note: "Bien" }

    // Une tâche non terminée ne peut pas être validée.
    expect((await academic.post("/api/validation", validation)).status).toBe(401)

    await student.put(`/api/tasks/${id}`, { estimatedHours: 6 })
    const done = await student.patch(`/api/tasks/${id}/status`, {
      status: "DONE",
      reason: "Tests réussis",
    })
    expect(done.body.data).toMatchObject({ status: "DONE", estimatedHours: 6 })
    // Même statut une deuxième fois, puis suppression d'une tâche terminée : refusés.
    const again = await student.patch(`/api/tasks/${id}/status`, { status: "DONE" })
    expect(again.status).toBe(400)
    expect((await student.delete(`/api/tasks/${id}`)).status).toBe(400)

    const history = await academic.get(`/api/task-history/task/${id}`)
    expect(history.body.data).toHaveLength(1)
    expect(history.body.data[0]).toMatchObject({
      fromStatus: "TODO",
      toStatus: "DONE",
      reason: "Tests réussis",
    })
    const one = await student.get(`/api/task-history/${history.body.data[0]._id}`)
    expect(one.body.data.reason).toBe("Tests réussis")

    expect((await academic.post("/api/validation", validation)).status).toBe(201)
    for (const path of [
      `task/${id}`,
      `userStory/${tree.story.id}`,
      `sprint/${tree.sprint.id}`,
    ]) {
      const read = await student.get(`/api/validation/${path}`)
      expect(read.body.data).toHaveLength(1)
    }
  })

  it("liste les tâches d'une user story et supprime une tâche non terminée", async () => {
    const { student: owner, story, task } = await createProjectTree()
    const student = as(owner)

    const list = await student.get(`/api/tasks/userStory/${story.id}`)
    expect(list.body.data).toHaveLength(1)
    expect((await student.get(`/api/tasks/${task.id}`)).status).toBe(200)
    expect((await student.delete(`/api/tasks/${task.id}`)).status).toBe(200)
    expect(await Task.countDocuments()).toBe(0)
  })
})

describe("Réunion", () => {
  it("modifie une réunion, puis l'encadrant académique la valide", async () => {
    const tree = await createProjectTree()
    const student = as(tree.student)
    const created = await student.post("/api/meetings", {
      projectId: tree.project.id,
      title: "Point",
      plannedDate: "2027-02-01T10:00:00.000Z",
      status: "PLANNED",
      refs: [{ referredToId: tree.task.id, referredToModel: "Task" }],
    })
    expect(created.status).toBe(201)
    const path = `/api/meetings/${created.body.data._id}`

    const updated = await student.patch(path, { title: "Point du sprint 1" })
    expect(updated.body.data.title).toBe("Point du sprint 1")
    const stranger = as(await createUser())
    expect((await stranger.patch(path, { title: "Piratage" })).status).toBe(403)

    const validated = await as(tree.academic).patch(`${path}/validate`)
    expect(validated.body.data.validatedAt).toBeTruthy()
    for (const member of [tree.student, tree.academic, tree.company]) {
      expect((await as(member).get("/api/meetings")).body.data).toHaveLength(1)
    }
  })

  it("refuse une référence qui n'existe pas (400)", async () => {
    const { student: owner, project } = await createProjectTree()

    for (const referredToModel of ["Task", "UserStory", "ReportVersion"]) {
      const response = await as(owner).post("/api/meetings", {
        projectId: project.id,
        title: "Point",
        plannedDate: "2027-02-01T10:00:00.000Z",
        status: "PLANNED",
        refs: [{ referredToId: new Types.ObjectId().toString(), referredToModel }],
      })
      expect(response.status).toBe(400)
    }
  })
})

describe("Versions du rapport", () => {
  it("lit, annote et supprime une version", async () => {
    const { student: owner, academic, project } = await createProjectTree()
    const student = as(owner)
    const report = await ReportVersion.create({
      projectId: project._id,
      versionNumber: 0,
      uploadedBy: owner.user._id,
    })
    const path = `/api/reports/${report.id}`

    expect((await student.patch(path, { notes: "Relu" })).body.data.notes).toBe("Relu")
    expect((await student.get(path)).body.data.notes).toBe("Relu")
    expect((await as(academic).get("/api/reports")).body.data).toHaveLength(1)
    expect((await student.delete(path)).status).toBe(204)
    expect(await ReportVersion.countDocuments()).toBe(0)
  })
})

describe("Tableau de bord", () => {
  it("donne les chiffres du projet à tous ses membres", async () => {
    const tree = await createProjectTree()
    await Task.create({
      title: "Terminée",
      status: "DONE",
      userStoryId: tree.story._id,
    })

    for (const member of [tree.student, tree.academic, tree.company]) {
      const overview = await as(member).get("/api/dashboard/overview")
      expect(overview.body.data.overallStats).toMatchObject({
        totalProjects: 1,
        totalSprints: 1,
        totalTasks: 2,
        completedTasks: 1,
        completionPercentage: 50,
      })
    }

    const student = as(tree.student)
    const project = await student.get(`/api/dashboard/project/${tree.project.id}`)
    expect(project.body.data.stats).toMatchObject({
      totalSprints: 1,
      totalUserStories: 1,
      totalTasks: 2,
    })
    for (const path of [
      `sprint/${tree.sprint.id}`,
      "sprints/stats",
      "summary",
      "active-projects",
      "timeline",
    ]) {
      expect((await student.get(`/api/dashboard/${path}`)).status).toBe(200)
    }
  })
})
