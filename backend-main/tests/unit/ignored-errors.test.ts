import dashboardController from "../../src/controllers/dashboard.controller"
import meetingController from "../../src/controllers/meeting.controller"
import { Sprint } from "../../src/models/sprint"
import dashboardService from "../../src/services/dashboard.service"
import meetingService from "../../src/services/meeting.service"

// Constats S2486 : la vraie cause est journalisée, et le client reçoit toujours une erreur 500.
// Chaque ligne donne la méthode testée, son contrôleur, puis l'appel à la base que l'on fait échouer.
const cases: [string, object, object, string][] = [
  ["getTimeline", dashboardController, dashboardService, "getProjectBasicInfo"],
  [
    "getProjectStats",
    dashboardController,
    dashboardService,
    "isUserAuthorizedForProject",
  ],
  ["getSprintDetails", dashboardController, Sprint, "findById"],
  [
    "getSprintsStats",
    dashboardController,
    dashboardService,
    "getProjectBasicInfo",
  ],
  [
    "getProjectsSummary",
    dashboardController,
    dashboardService,
    "getProjectsSummary",
  ],
  [
    "getActiveProjects",
    dashboardController,
    dashboardService,
    "getActiveProjects",
  ],
  ["getAllMeetings", meetingController, meetingService, "getAllMeetings"],
]

describe("Erreurs ignorées", () => {
  it.each(cases)(
    "%s journalise la cause et répond 500",
    async (method, controller, source, call) => {
      const cause = new Error("base de données indisponible")
      jest.spyOn(source as any, call).mockRejectedValue(cause)
      const log = jest.spyOn(console, "error").mockImplementation(() => {})
      const next = jest.fn()
      const req = { user: { id: "u" }, params: { projectId: "p", sprintId: "s" } }

      await (controller as any)[method](req, {}, next)

      expect(log).toHaveBeenCalledWith(cause)
      expect(next).toHaveBeenCalledTimes(1)
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 500,
          message: "Internal server error",
        }),
      )
    },
  )
})
