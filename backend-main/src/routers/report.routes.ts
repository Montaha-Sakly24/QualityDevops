import express from "express"
import { checkObjectId } from "../middlewares/objectId.middleware"
import { roleGuard } from "../middlewares/roleGuard.middleware"
import { UserRole } from "../models/enums"
import { validateRequest } from "../middlewares/validation.middleware"
import { reportController } from "../controllers/report.controller"
import multer from "multer"
import { UpdateReportSchema } from "../schemas/report.schema"
import upload from "../middlewares/multer.middleware"

const router = express.Router()

router.param("reportId", checkObjectId)

const storage = multer.memoryStorage()

router.get(
  "/",
  roleGuard(UserRole.ETUDIANT, UserRole.ENCADRANT_UNIVERSITAIRE, UserRole.ENCADRANT_ENTREPRISE),
  reportController.getAllReports,
)

router.post(
  "/",
  roleGuard(UserRole.ETUDIANT),
  upload.single("reportFile"),
  reportController.UploadReport,
)
router.patch(
  "/:reportId",
  roleGuard(UserRole.ETUDIANT),
  validateRequest(UpdateReportSchema, "body"),
  reportController.updateReport,
)

router.get(
  "/:reportId",
  roleGuard(UserRole.ETUDIANT),
  reportController.getReportsById,
)

router.delete(
  "/:reportId",
  roleGuard(UserRole.ETUDIANT),
  reportController.deleteReport,
)

router.use("/report-file", express.static("uploads"))

export default router
