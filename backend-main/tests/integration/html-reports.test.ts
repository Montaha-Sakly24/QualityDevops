import { Types } from "mongoose"
import request from "supertest"
import app from "../../src/app"
import { SprintStatus, TaskStatus } from "../../src/models/enums"
import { Meeting } from "../../src/models/meeting"
import { Project } from "../../src/models/project"
import { ReportVersion } from "../../src/models/reportVersion"
import { Sprint } from "../../src/models/sprint"
import { Task } from "../../src/models/task"
import { TaskHistory } from "../../src/models/taskHistory"
import { UserStory } from "../../src/models/userStory"
import { Validation } from "../../src/models/validation"
import {
  clearDatabase,
  createUser,
  startDatabase,
  stopDatabase,
} from "./helpers"

beforeAll(startDatabase, 600_000)
afterEach(clearDatabase)
afterAll(stopDatabase)

// Un projet avec un sprint et cinq tâches : deux terminées (dont une validée) et une dans chaque autre état.
async function createReportData() {
  const { user, authorization } = await createUser()
  const project = await Project.create({
    title: "PFE de test",
    startDate: new Date("2027-01-01"),
    endDate: new Date("2027-06-30"),
    student: user._id,
  })
  const sprint = await Sprint.create({
    projectId: project._id,
    title: "Sprint 1",
    startDate: new Date("2027-01-01"),
    endDate: new Date("2027-01-15"),
    order: 1,
    status: SprintStatus.IN_PROGRESS,
  })
  const story = await UserStory.create({
    title: "Se connecter",
    sprintId: sprint._id,
  })
  const createTask = (title: string, status: TaskStatus) =>
    Task.create({ title, status, userStoryId: story._id })
  const validated = await createTask("Validée", TaskStatus.DONE)
  await createTask("À valider", TaskStatus.DONE)
  await createTask("En cours", TaskStatus.IN_PROGRESS)
  await createTask("En pause", TaskStatus.STANDBY)
  await createTask("À faire", TaskStatus.TO_DO)
  await Validation.create({
    taskId: validated._id,
    validatorId: user._id,
    status: "VALIDATED",
  })
  await TaskHistory.create({
    taskId: validated._id,
    fromStatus: TaskStatus.IN_PROGRESS,
    toStatus: TaskStatus.DONE,
    changedBy: user._id,
    reason: "Travail terminé",
  })
  return { user, authorization, project, sprint }
}

describe("Rapport HTML de sprint", () => {
  it("compte les tâches par état et les validations", async () => {
    const { authorization, project, sprint } = await createReportData()

    const response = await request(app)
      .get(
        `/api/html-reports/projects/${project._id}/sprints/${sprint._id}/html-report`,
      )
      .set("Authorization", authorization)

    expect(response.status).toBe(200)
    const { data } = response.body
    expect(data.sprint).toMatchObject({ title: "Sprint 1", order: 1 })
    expect(data.statistics).toEqual({
      totalTasks: 5,
      doneTasks: 2,
      inProgressTasks: 1,
      standbyTasks: 1,
      todoTasks: 1,
      progress: 40,
      validatedTasks: 1,
      pendingValidations: 1,
      validationRate: 50,
      userStoriesCount: 1,
    })
    expect(data.userStories[0].tasks).toHaveLength(5)
    expect(data.taskHistory[0]).toMatchObject({ reason: "Travail terminé" })
  })

  it("refuse le rapport à une personne extérieure au projet (403)", async () => {
    const { project, sprint } = await createReportData()
    const stranger = await createUser()

    const response = await request(app)
      .get(
        `/api/html-reports/projects/${project._id}/sprints/${sprint._id}/html-report`,
      )
      .set("Authorization", stranger.authorization)

    expect(response.status).toBe(403)
  })
})

describe("Journal du rapport HTML global", () => {
  it("contient chaque type d'événement, du plus récent au plus ancien", async () => {
    const { user, authorization, project } = await createReportData()
    await Meeting.create({
      projectId: project._id as Types.ObjectId,
      title: "Point d'avancement",
      plannedDate: new Date("2020-01-01"),
      status: "PLANNED",
      plannedBy: user._id,
    })
    await ReportVersion.create({
      projectId: project._id,
      versionNumber: 3,
      uploadedBy: user._id,
    })

    const response = await request(app)
      .get(`/api/html-reports/projects/${project._id}/global-html-report`)
      .set("Authorization", authorization)

    expect(response.status).toBe(200)
    const { timeline } = response.body.data.dashboard
    const titles = timeline.map((event: { title: string }) => event.title)
    expect([...titles].sort()).toEqual([
      "Changement de statut de tâche",
      "Dépôt de rapport v3",
      "Point d'avancement",
      "Validation de tâche",
    ])
    // La réunion date de 2020 : elle doit être la dernière.
    expect(titles.at(-1)).toBe("Point d'avancement")
  })
})
