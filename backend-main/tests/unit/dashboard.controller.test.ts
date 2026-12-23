import { Types } from "mongoose"
import dashboardController from "../../src/controllers/dashboard.controller"
import dashboardService from "../../src/services/dashboard.service"

const userId = new Types.ObjectId().toString()

// Fausse réponse Express : on lit ensuite ce que le contrôleur a envoyé.
const fakeResponse = () => ({ json: jest.fn() }) as any

describe("DashboardController", () => {
  it("additionne les tâches de tous les projets et calcule l'avancement", async () => {
    const projectA = new Types.ObjectId()
    const projectB = new Types.ObjectId()
    jest
      .spyOn(dashboardService, "getUserProjects")
      .mockResolvedValue([{ _id: projectA }, { _id: projectB }] as any)
    jest.spyOn(dashboardService, "getTasksStatistics").mockResolvedValue([
      {
        _id: projectA,
        totalTasks: 4,
        completedTasks: 3,
        tasksInProgress: 1,
        tasksBlocked: 0,
        tasksTodo: 0,
      },
      {
        _id: projectB,
        totalTasks: 6,
        completedTasks: 1,
        tasksInProgress: 2,
        tasksBlocked: 1,
        tasksTodo: 2,
      },
    ])
    jest
      .spyOn(dashboardService, "getSprintsByProjectIds")
      .mockResolvedValue([] as any)
    jest
      .spyOn(dashboardService, "getUpcomingMeetings")
      .mockResolvedValue([] as any)
    jest
      .spyOn(dashboardService, "getPendingValidationsCount")
      .mockResolvedValue(0)
    jest
      .spyOn(dashboardService, "getRecentReportVersions")
      .mockResolvedValue([] as any)
    const res = fakeResponse()
    const next = jest.fn()

    await dashboardController.getOverview(
      { user: { id: userId } } as any,
      res,
      next,
    )

    expect(next).not.toHaveBeenCalled()
    const { overallStats, projects } = res.json.mock.calls[0][0].data
    expect(overallStats).toMatchObject({
      totalProjects: 2,
      totalTasks: 10,
      completedTasks: 4,
      tasksInProgress: 3,
      tasksBlocked: 1,
      tasksTodo: 2,
      completionPercentage: 40,
    })
    // Chaque projet garde ses propres chiffres.
    expect(projects[0].stats.completionPercentage).toBe(75)
    expect(projects[1].stats.completionPercentage).toBe(17)
  })

  it("refuse les statistiques d'un projet à une personne extérieure (403)", async () => {
    jest
      .spyOn(dashboardService, "isUserAuthorizedForProject")
      .mockResolvedValue(false as any)
    const readProject = jest.spyOn(dashboardService, "getProjectById")
    const res = fakeResponse()
    const next = jest.fn()

    await dashboardController.getProjectStats(
      {
        user: { id: userId },
        params: { projectId: new Types.ObjectId().toString() },
      } as any,
      res,
      next,
    )

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 403 }),
    )
    // Le projet n'est même pas lu, et rien n'est renvoyé.
    expect(readProject).not.toHaveBeenCalled()
    expect(res.json).not.toHaveBeenCalled()
  })
})
