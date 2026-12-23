import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import { createTaskSchema, updateTaskSchema } from "@/schemas/tasks.schema"
import type { Task, CreateTaskDto } from "@/types/task.types"
import { isAxiosError } from "axios"
import { UserRole } from "@/types/enums"
import projectService from "@/services/project.service"

interface TaskFormValues {
  title: string
  description: string
  userStoryId: string
  estimatedHours: number
  supervisorEmail: string
}

interface TaskFormProps {
  userStoryId: string
  task?: Task
  onSubmit: (data: CreateTaskDto) => Promise<void>
  onCancel: () => void
  isPending?: boolean
}

export function TaskForm({
  userStoryId,
  task,
  onSubmit,
  onCancel,
  isPending,
}: TaskFormProps) {
  const isEditing = !!task

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(
      isEditing ? updateTaskSchema : createTaskSchema,
    ) as any,
    defaultValues: {
      title: task?.title || "",
      description: task?.description || "",
      userStoryId:
        typeof task?.userStoryId === "object"
          ? (task.userStoryId as any)._id
          : task?.userStoryId || userStoryId,
      estimatedHours: task?.estimatedHours || 0,
      supervisorEmail: (task?.assignedId as any)?.email || "",
    },
  })

  useEffect(() => {
    if (task) {
      form.reset({
        title: task.title || "",
        description: task.description || "",
        userStoryId:
          typeof task.userStoryId === "object"
            ? (task.userStoryId as any)._id
            : task.userStoryId,
        estimatedHours: task.estimatedHours || 0,
        supervisorEmail: (task.assignedId as any)?.email || "",
      })
    }
  }, [task, form])

  const handleInternalSubmit = async (data: TaskFormValues) => {
    let user
    try {
      user = await projectService.getUserByEmail(data.supervisorEmail)
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) {
        form.setError("supervisorEmail", { message: "No user found with this email." }, { shouldFocus: true })
      } else {
        form.setError("root", { message: "Could not verify the supervisor. Please try again." })
      }
      return
    }

    if (!user?._id || (user.role !== UserRole.ENCADRANT_UNIVERSITAIRE && user.role !== UserRole.ENCADRANT_ENTREPRISE)) {
      form.setError("supervisorEmail", {
        message: "Select a university or company supervisor.",
      }, { shouldFocus: true })
      return
    }

    try {
      await onSubmit({
        title: data.title,
        description: data.description,
        estimatedHours: data.estimatedHours,
        userStoryId: data.userStoryId,
        assignedId: user._id,
      })
    } catch (error) {
      const forbidden = isAxiosError(error) && error.response?.status === 403
      form.setError("root", {
        message: forbidden
          ? "You do not have permission to save this task."
          : "Could not save the task. Please try again.",
      })
    }
  }

  const saving = isPending || form.formState.isSubmitting

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleInternalSubmit)}
        className="space-y-4"
      >
        {form.formState.errors.root && (
          <div role="alert" className="p-3 bg-red-50 text-red-800 text-sm rounded-lg border border-red-100">
            {form.formState.errors.root.message}
          </div>
        )}

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Task Title</FormLabel>
              <FormControl>
                <Input placeholder="Enter task title..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Technical details and requirements..."
                  className="resize-none min-h-[100px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="estimatedHours"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Estimated Hours</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    {...field}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === "" ? 0 : Number(e.target.value),
                      )
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="supervisorEmail"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Supervisor Email</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    placeholder="example@isamm.uma.tn"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="min-w-[100px]">
            {saving
              ? "Saving..."
              : isEditing
                ? "Update Task"
                : "Create Task"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
