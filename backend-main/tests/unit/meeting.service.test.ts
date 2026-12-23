import { Types } from "mongoose"
import { Meeting } from "../../src/models/meeting"
import { Project } from "../../src/models/project"
import meetingService from "../../src/services/meeting.service"
import errors from "../../src/util/errorsContants"

const newId = () => new Types.ObjectId()

describe("MeetingService", () => {
  it("refuse de planifier une réunion si l'étudiant n'a pas ce projet", async () => {
    const studentId = newId().toString()
    const projectId = newId().toString()
    const findProject = jest.spyOn(Project, "findOne").mockResolvedValue(null)
    const create = jest.spyOn(Meeting, "create")

    await expect(
      meetingService.scheduleMeeting(
        {
          projectId,
          title: "Point d'avancement",
          plannedDate: new Date("2027-01-15"),
          status: "PLANNED",
        },
        studentId,
      ),
    ).rejects.toThrow(errors.PROJECT.NO_PROJECT.message)

    // La recherche porte bien sur ce projet ET sur cet étudiant.
    expect(findProject).toHaveBeenCalledWith({
      _id: projectId,
      student: studentId,
    })
    expect(create).not.toHaveBeenCalled()
  })

  it("ne montre une réunion qu'à la personne qui l'a planifiée", async () => {
    const owner = newId()
    const meeting = { _id: newId(), plannedBy: owner }
    jest.spyOn(Meeting, "findById").mockResolvedValue(meeting as any)

    await expect(
      meetingService.getMeetingById(meeting._id.toString(), owner.toString()),
    ).resolves.toBe(meeting)
    await expect(
      meetingService.getMeetingById(meeting._id.toString(), newId().toString()),
    ).rejects.toThrow(errors.AUTH.UNAUTHORIZED.message)
  })

  it("ne laisse valider une réunion que par l'encadrant académique du projet", async () => {
    const supervisor = newId()
    const save = jest.fn()
    const meeting: any = { projectId: newId(), save }
    jest.spyOn(Meeting, "findById").mockResolvedValue(meeting)
    jest
      .spyOn(Project, "findById")
      .mockResolvedValue({ academicSupervisor: supervisor } as any)

    await expect(
      meetingService.validateMeetingBySupervisor("id", newId().toString()),
    ).rejects.toThrow(errors.AUTH.UNAUTHORIZED.message)
    expect(meeting.validatedAt).toBeUndefined()
    expect(save).not.toHaveBeenCalled()

    await meetingService.validateMeetingBySupervisor("id", supervisor.toString())
    expect(meeting.validatedAt).toBeInstanceOf(Date)
    expect(save).toHaveBeenCalledTimes(1)
  })
})
