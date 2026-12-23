import jwt from "jsonwebtoken"
import { Types } from "mongoose"
import request from "supertest"
import app from "../../src/app"
import { UserRole } from "../../src/models/enums"
import { ReportVersion } from "../../src/models/reportVersion"
import { TaskHistory } from "../../src/models/taskHistory"
import { User } from "../../src/models/user"
import authRouter from "../../src/routers/auth.routes"
import dashboardRouter from "../../src/routers/dashboard.routes"
import htmlReportRouter from "../../src/routers/htmlReport.routes"
import meetingRouter from "../../src/routers/meeting.routes"
import projectRouter from "../../src/routers/project.routes"
import reportRouter from "../../src/routers/report.routes"
import sprintRouter from "../../src/routers/sprint.routes"
import taskHistoryRouter from "../../src/routers/TaskHistory.routes"
import taskRouter from "../../src/routers/tasks.routes"
import userStoryRouter from "../../src/routers/userStory.routes"
import validationRouter from "../../src/routers/validation.routes"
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

type Method = "get" | "post" | "put" | "patch" | "delete"

const { ETUDIANT, ENCADRANT_ENTREPRISE, ENCADRANT_UNIVERSITAIRE } = UserRole
const everyone = Object.values(UserRole)
const supervisors = [ENCADRANT_ENTREPRISE, ENCADRANT_UNIVERSITAIRE]

// Rôles autorisés sur chaque route protégée. Toute nouvelle route doit être ajoutée ici.
const allowedRoles: Record<string, UserRole[]> = {
  "get /api/auth/users/by-email/:email": everyone,
  "get /api/dashboard/timeline": everyone,
  "get /api/dashboard/overview": everyone,
  "get /api/dashboard/project/:projectId": everyone,
  "get /api/dashboard/sprints/stats": everyone,
  "get /api/dashboard/sprint/:sprintId": everyone,
  "get /api/dashboard/summary": everyone,
  "get /api/dashboard/active-projects": everyone,
  "get /api/html-reports/projects/:projectId/sprints/:sprintId/html-report": [
    ETUDIANT,
  ],
  "get /api/html-reports/projects/:projectId/global-html-report": [ETUDIANT],
  "post /api/meetings/": [ETUDIANT],
  "get /api/meetings/:id": everyone,
  "get /api/meetings/": everyone,
  "delete /api/meetings/:id": [ETUDIANT],
  "patch /api/meetings/:id": [ETUDIANT],
  "patch /api/meetings/:id/validate": [ENCADRANT_UNIVERSITAIRE],
  "post /api/projects/": [ETUDIANT],
  "get /api/projects/": everyone,
  "get /api/projects/my-project": everyone,
  "get /api/projects/:id": everyone,
  "put /api/projects/:id": [ETUDIANT],
  "delete /api/projects/:id": [ETUDIANT],
  "patch /api/projects/:id/archive": [ETUDIANT],
  "get /api/reports/": everyone,
  "post /api/reports/": [ETUDIANT],
  "patch /api/reports/:reportId": [ETUDIANT],
  "get /api/reports/:reportId": [ETUDIANT],
  "delete /api/reports/:reportId": [ETUDIANT],
  "post /api/sprints/": [ETUDIANT],
  "get /api/sprints/project/:projectId": everyone,
  "get /api/sprints/:id": everyone,
  "put /api/sprints/:id": [ETUDIANT],
  "delete /api/sprints/:id": [ETUDIANT],
  "get /api/task-history/:historyId": everyone,
  "get /api/task-history/task/:taskId": everyone,
  "post /api/tasks/": [ETUDIANT],
  "get /api/tasks/:id": [ETUDIANT],
  "get /api/tasks/userStory/:userStoryId": everyone,
  "put /api/tasks/:id": [ETUDIANT],
  "patch /api/tasks/:id/status": [ETUDIANT],
  "delete /api/tasks/:id": [ETUDIANT],
  "post /api/user-stories/": [ETUDIANT],
  "get /api/user-stories/": everyone,
  "get /api/user-stories/:id": everyone,
  "put /api/user-stories/:id": [ETUDIANT],
  "delete /api/user-stories/:id": [ETUDIANT],
  "post /api/validation/": supervisors,
  "get /api/validation/task/:taskId": everyone,
  "get /api/validation/userStory/:userStoryId": everyone,
  "get /api/validation/sprint/:sprintId": everyone,
}
const publicRoutes = [
  "post /api/auth/signup",
  "post /api/auth/login",
  "post /api/auth/refresh-token",
]
const routes = Object.keys(allowedRoles)

// Envoie une requête sur une route, en remplaçant ses paramètres (:id…) par la valeur donnée.
const send = (route: string, id: string, authorization?: string, body?: object) => {
  const [method, path] = route.split(" ") as [Method, string]
  const pending = request(app)[method](path.replace(/:\w+/g, id)).timeout(5_000)
  if (authorization) pending.set("Authorization", authorization)
  return method === "get" ? pending : pending.send(body ?? {})
}

const unknownId = () => new Types.ObjectId().toString()

describe("M4 : accès aux routes protégées", () => {
  it("connaît toutes les routes de l'API", () => {
    const routers = {
      auth: authRouter,
      dashboard: dashboardRouter,
      "html-reports": htmlReportRouter,
      meetings: meetingRouter,
      projects: projectRouter,
      reports: reportRouter,
      sprints: sprintRouter,
      "task-history": taskHistoryRouter,
      tasks: taskRouter,
      "user-stories": userStoryRouter,
      validation: validationRouter,
    }
    const existing = Object.entries(routers).flatMap(([name, router]) =>
      router.stack.flatMap(({ route }: any) =>
        route
          ? Object.keys(route.methods).map((m) => `${m} /api/${name}${route.path}`)
          : [],
      ),
    )

    expect([...routes, ...publicRoutes].sort()).toEqual(existing.sort())
  })

  it("refuse toute requête sans jeton ou avec un faux jeton (401)", async () => {
    const forged = `Bearer ${jwt.sign({ id: unknownId(), role: ETUDIANT }, "mauvaise-cle")}`
    const accepted: string[] = []
    for (const route of routes) {
      if ((await send(route, unknownId())).status !== 401) accepted.push(route)
      if ((await send(route, unknownId(), forged)).status !== 401)
        accepted.push(`${route} (faux jeton)`)
    }

    expect(accepted).toEqual([])
  })

  it("refuse les rôles non autorisés (403)", async () => {
    const wrong: string[] = []
    for (const role of everyone) {
      const { authorization } = await createUser(role)
      for (const route of routes.filter((r) => !allowedRoles[r].includes(role))) {
        const { status } = await send(route, unknownId(), authorization)
        if (status !== 403) wrong.push(`${role} ${route} : ${status}`)
      }
    }

    expect(wrong).toEqual([])
  })

  it("refuse les données d'un projet à une personne qui n'en fait pas partie", async () => {
    const { student, project, sprint, story, task } = await createProjectTree()
    const history = await TaskHistory.create({
      taskId: task._id,
      fromStatus: "TODO",
      toStatus: "DONE",
      changedBy: student.user._id,
    })
    const report = await ReportVersion.create({
      projectId: project._id,
      versionNumber: 0,
      uploadedBy: student.user._id,
    })
    const stranger = await createUser()
    const targets: [string, Types.ObjectId][] = [
      ["get /api/dashboard/project/:projectId", project._id],
      ["get /api/dashboard/sprint/:sprintId", sprint._id],
      ["get /api/projects/:id", project._id],
      ["delete /api/projects/:id", project._id],
      ["patch /api/projects/:id/archive", project._id],
      ["get /api/sprints/project/:projectId", project._id],
      ["get /api/sprints/:id", sprint._id],
      ["delete /api/sprints/:id", sprint._id],
      ["get /api/user-stories/:id", story._id],
      ["delete /api/user-stories/:id", story._id],
      ["get /api/tasks/:id", task._id],
      ["get /api/tasks/userStory/:userStoryId", story._id],
      ["delete /api/tasks/:id", task._id],
      ["get /api/task-history/:historyId", history._id],
      ["get /api/task-history/task/:taskId", task._id],
      ["get /api/validation/task/:taskId", task._id],
      ["get /api/validation/userStory/:userStoryId", story._id],
      ["get /api/validation/sprint/:sprintId", sprint._id],
      ["get /api/reports/:reportId", report._id],
      ["patch /api/reports/:reportId", report._id],
      ["delete /api/reports/:reportId", report._id],
    ]
    const wrong: string[] = []
    for (const [route, id] of targets) {
      const status = await send(route, id.toString(), stranger.authorization).then(
        (response) => response.status,
        (error) => error.message,
      )
      if (![401, 403].includes(status)) wrong.push(`${route} : ${status}`)
    }

    // Déplacer sa propre user story vers le sprint d'un autre projet est refusé aussi.
    const other = await createProjectTree()
    const moved = await send(
      "put /api/user-stories/:id",
      other.story.id,
      other.student.authorization,
      { sprintId: sprint.id },
    )
    if (moved.status !== 403) wrong.push(`déplacement : ${moved.status}`)

    expect(wrong).toEqual([])
  }, 30_000)
})

describe("M6 : requêtes malformées ou injectées", () => {
  it("refuse une connexion par injection NoSQL (400)", async () => {
    await createUser()

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: { $ne: null }, password: { $ne: null } })

    expect(response.status).toBe(400)
  })

  it("refuse les corps de requête invalides (400)", async () => {
    const { student, academic, project, sprint, story, task } =
      await createProjectTree()
    const report = await ReportVersion.create({
      projectId: project._id,
      versionNumber: 0,
      uploadedBy: student.user._id,
    })
    const meeting = await request(app)
      .post("/api/meetings")
      .set("Authorization", student.authorization)
      .send({
        projectId: project._id,
        title: "Point",
        plannedDate: "2027-02-01T10:00:00.000Z",
        status: "PLANNED",
      })
    const injected = { $gt: "" }
    const id = (document: { _id: Types.ObjectId }) => document._id.toString()
    const requests: [string, string, object][] = [
      ["post /api/auth/signup", "", { email: "pas-un-email", role: "ADMIN" }],
      ["post /api/projects/", "", { title: "" }],
      ["put /api/projects/:id", id(project), { state: "INCONNU" }],
      ["put /api/projects/:id", id(project), { title: injected }],
      ["post /api/sprints/", "", { title: "S", order: -1, projectId: id(project) }],
      ["put /api/sprints/:id", id(sprint), { order: 1.5 }],
      ["post /api/user-stories/", "", { title: "", sprintId: id(sprint) }],
      ["put /api/user-stories/:id", id(story), { priority: 99 }],
      ["put /api/user-stories/:id", id(story), { title: "" }],
      ["post /api/tasks/", "", { userStoryId: id(story) }],
      ["post /api/tasks/", "", { title: injected, userStoryId: id(story) }],
      ["put /api/tasks/:id", id(task), { estimatedHours: -5 }],
      ["patch /api/tasks/:id/status", id(task), { status: injected }],
      [
        "post /api/meetings/",
        "",
        { projectId: id(project), title: "M", plannedDate: "demain", status: "PLANNED" },
      ],
      ["patch /api/meetings/:id", meeting.body.data._id, { status: "INCONNU" }],
      ["patch /api/meetings/:id", meeting.body.data._id, { title: "" }],
      ["patch /api/reports/:reportId", id(report), { notes: injected }],
    ]
    const accepted: string[] = []
    for (const [route, param, body] of requests) {
      const { status } = await send(route, param, student.authorization, body)
      if (status !== 400) accepted.push(`${route} ${JSON.stringify(body)} : ${status}`)
    }
    const validation = await send(
      "post /api/validation/",
      "",
      academic.authorization,
      { taskId: injected, status: "VALIDATED" },
    )
    if (validation.status !== 400) accepted.push(`validation : ${validation.status}`)

    expect(accepted).toEqual([])
  })

  it("ne laisse pas modifier l'auteur ou le fichier d'un rapport", async () => {
    const { student, project } = await createProjectTree()
    const report = await ReportVersion.create({
      projectId: project._id,
      versionNumber: 0,
      fileUrl: "original.pdf",
      uploadedBy: student.user._id,
    })

    await send("patch /api/reports/:reportId", report.id, student.authorization, {
      notes: "Version relue",
      fileUrl: "autre.pdf",
      uploadedBy: unknownId(),
    })

    const saved = await ReportVersion.findById(report._id)
    expect(saved?.notes).toBe("Version relue")
    expect(saved?.fileUrl).toBe("original.pdf")
    expect(saved?.uploadedBy).toEqual(student.user._id)
  })
})

describe("M11 : cas anormaux sans erreur 500", () => {
  // Une requête sans réponse au bout de 5 s compte aussi comme une panne.
  const findFailures = async (id: string) => {
    const failures: string[] = []
    for (const role of everyone) {
      const { authorization } = await createUser(role)
      for (const route of routes.filter((r) => allowedRoles[r].includes(role))) {
        const status = await send(route, id, authorization).then(
          (response) => response.status,
          () => "aucune réponse",
        )
        if (typeof status !== "number" || status >= 500)
          failures.push(`${role} ${route} : ${status}`)
      }
    }
    return failures
  }

  it("répond sans erreur 500 si l'élément n'existe pas", async () => {
    expect(await findFailures(unknownId())).toEqual([])
  }, 120_000)

  it("répond sans erreur 500 si l'identifiant est mal écrit", async () => {
    expect(await findFailures("abc")).toEqual([])
  }, 120_000)

  it("répond 400 si le JSON reçu est incomplet", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": ')

    expect(response.status).toBe(400)
  })

  it("répond 400 si un identifiant du corps de la requête est mal écrit", async () => {
    const { student, academic, project } = await createProjectTree()
    const meeting = { title: "M", plannedDate: "2027-02-01", status: "PLANNED" }
    const statuses = [
      await send("post /api/tasks/", "", student.authorization, {
        title: "T",
        userStoryId: "abc",
      }),
      await send("post /api/meetings/", "", student.authorization, {
        ...meeting,
        projectId: "abc",
      }),
      await send("post /api/meetings/", "", student.authorization, {
        ...meeting,
        projectId: project.id,
        refs: [{ referredToId: "abc", referredToModel: "Task" }],
      }),
      await send("post /api/validation/", "", academic.authorization, {
        taskId: "abc",
        status: "VALIDATED",
      }),
      await request(app)
        .get("/api/user-stories?sprintId=abc")
        .set("Authorization", student.authorization),
    ].map((response) => response.status)

    expect(statuses).toEqual([400, 400, 400, 400, 400])
  })

  it("répond 400 si le rapport envoyé n'est pas un PDF ou dépasse 5 Mo", async () => {
    const { student } = await createProjectTree()
    const upload = (content: Buffer, filename: string, contentType: string) =>
      request(app)
        .post("/api/reports")
        .set("Authorization", student.authorization)
        .attach("reportFile", content, { filename, contentType })

    const text = await upload(Buffer.from("texte"), "a.txt", "text/plain")
    const big = await upload(
      Buffer.alloc(5 * 1024 * 1024 + 1),
      "a.pdf",
      "application/pdf",
    )

    expect([text.status, big.status]).toEqual([400, 400])
    expect(await User.countDocuments()).toBe(3)
  })
})
