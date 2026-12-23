import { Router } from "express"
import { checkObjectId } from "../middlewares/objectId.middleware"
import { roleGuard } from "../middlewares/roleGuard.middleware"
import { UserRole } from "../models/enums"
import { validateRequest } from "../middlewares/validation.middleware"
import { scheduleMeetingSchema } from "../schemas/meeting.schema"
import meetingController from "../controllers/meeting.controller"

const router = Router()

router.param("id", checkObjectId)

router.post(
  "/",
  roleGuard(UserRole.ETUDIANT),
  validateRequest(scheduleMeetingSchema, "body"),
  meetingController.scheduleMeeting,
)

router.get("/:id", meetingController.getMeetingById)

router.get("/", meetingController.getAllMeetings)

router.delete(
  "/:id",
  roleGuard(UserRole.ETUDIANT),
  meetingController.deleteMeeting,
)
router.patch(
  "/:id",
  roleGuard(UserRole.ETUDIANT),
  validateRequest(scheduleMeetingSchema.partial(), "body"),
  meetingController.updateMeetingByStudent,
)

router.patch(
  "/:id/validate",
  roleGuard(UserRole.ENCADRANT_UNIVERSITAIRE),
  meetingController.validateMeetingBySupervisor,
)

export default router
