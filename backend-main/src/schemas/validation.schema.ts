import z from "zod"
import { objectIdSchema } from "./objectId.schema"
import { ValidationStatus } from "../models/enums"

export const createValidationSchema = z.object({
  taskId: objectIdSchema,
  status: z.enum(Object.values(ValidationStatus)),
  meetingId: objectIdSchema.optional(),
  note: z.string().optional(),
})
export type TcreateValidationSchema = z.infer<typeof createValidationSchema>
