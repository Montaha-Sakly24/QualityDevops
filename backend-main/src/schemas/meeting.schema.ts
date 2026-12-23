import { z } from "zod"
import { objectIdSchema } from "./objectId.schema"
import { MeetingStatus } from "../models/enums"
import { RefModel } from "../models/enums"

export const referenceSchema = z.object({
  referredToId: objectIdSchema,
  referredToModel: z.enum(Object.values(RefModel)),
})
export type TReferenceSchema = z.infer<typeof referenceSchema>

export const scheduleMeetingSchema = z.object({
  projectId: objectIdSchema,
  title: z.string().min(1, "The title is required"),
  plannedDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), "The date is invalid")
    .transform((val) => new Date(val)),
  status: z.enum(Object.values(MeetingStatus)),
  refs: z.array(referenceSchema).optional(),
})
export type TscheduleMeetingSchema = z.infer<typeof scheduleMeetingSchema>
