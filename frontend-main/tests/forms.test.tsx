import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MeetingForm } from "@/components/meetings/meeting-form"
import { ProjectForm } from "@/components/projects/project-form"
import { ReportForm } from "@/components/reportsVersions/report-form"
import { SprintForm } from "@/components/sprints/sprint-form"
import { TaskForm } from "@/components/tasks/task-form"
import { UserStoryForm } from "@/components/userStories/userStory-form"
import LoginPage from "@/pages/login"
import SignupPage from "@/pages/signup"
import authService from "@/services/auth.service"
import projectService from "@/services/project.service"

// M15 : chaque formulaire principal bloque une saisie invalide et affiche un message.
// Chaque test finit par une saisie correcte : le formulaire ne bloque donc pas tout.

const onSubmit = vi.fn()
const onCancel = vi.fn()

beforeEach(() => onSubmit.mockReset())
afterEach(cleanup)

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }))

const renderPage = (page: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  )

describe("M15 : formulaires principaux", () => {
  it("connexion : refuse un e-mail invalide et un mot de passe vide", async () => {
    const login = vi.spyOn(authService, "login").mockResolvedValue({} as never)
    renderPage(<LoginPage />)

    fill("Email", "pas-un-email")
    await submit("Login")
    expect(await screen.findByText("invalid Email")).toBeTruthy()
    expect(screen.getByText("The password is required")).toBeTruthy()
    expect(login).not.toHaveBeenCalled()

    fill("Email", "a@example.com")
    fill("Password", "motdepasse")
    await submit("Login")
    await vi.waitFor(() => expect(login).toHaveBeenCalledOnce())
  })

  it("inscription : refuse des mots de passe différents", async () => {
    const signup = vi.spyOn(authService, "signup").mockResolvedValue({} as never)
    renderPage(<SignupPage />)

    fill("First Name", "Prénom")
    fill("Last Name", "Test")
    fill("Email", "a@example.com")
    fill("Password", "motdepasse")
    fill("Confirm Password", "autre-valeur")
    await submit("Create account")
    expect(await screen.findByText("Passwords don't match")).toBeTruthy()
    expect(signup).not.toHaveBeenCalled()

    fill("Confirm Password", "motdepasse")
    await submit("Create account")
    await vi.waitFor(() => expect(signup).toHaveBeenCalledOnce())
  })

  it("projet : refuse un titre vide et une date de fin avant le début", async () => {
    render(<ProjectForm onSubmit={onSubmit} onCancel={onCancel} />)

    fill("Description", "Projet de test")
    fill("Academic Supervisor Email", "a@example.com")
    fill("Company Supervisor Email", "b@example.com")
    await submit("Create")
    expect(await screen.findByText("The title is required")).toBeTruthy()

    fill("Project Title", "PFE")
    fill("Start Date", "2027-06-30")
    fill("End Date", "2027-01-01")
    await submit("Create")
    expect(
      await screen.findByText("End date must be after start date"),
    ).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fill("End Date", "2027-12-31")
    await submit("Create")
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  })

  it("sprint : refuse un titre vide et une date de fin avant le début", async () => {
    render(<SprintForm projectId="p" onSubmit={onSubmit} onCancel={onCancel} />)

    await submit("Create")
    expect(await screen.findByText("The title is required")).toBeTruthy()

    fill("Sprint Title", "Sprint 1")
    fill("Start Date", "2027-01-15")
    fill("End Date", "2027-01-01")
    await submit("Create")
    expect(
      await screen.findByText("End date must be after start date"),
    ).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fill("End Date", "2027-01-30")
    await submit("Create")
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  })

  it("user story : refuse un titre vide, à la création et à la modification", async () => {
    render(<UserStoryForm sprintId="s" onSubmit={onSubmit} onCancel={onCancel} />)

    await submit("Create")
    expect(await screen.findByText("Title is required")).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fill("User Story Title", "Se connecter")
    await submit("Create")
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())

    cleanup()
    onSubmit.mockReset()
    const userStory = { _id: "u", title: "Se connecter", priority: 1 } as never
    render(
      <UserStoryForm
        sprintId="s"
        userStory={userStory}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    )
    fill("User Story Title", "")
    await submit("Update")
    expect(await screen.findByText("Title is required")).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("tâche : refuse un titre vide, à la création et à la modification", async () => {
    vi.spyOn(projectService, "getUserByEmail").mockResolvedValue({
      _id: "e",
      role: "ENCADRANT_UNIVERSITAIRE",
    } as never)
    render(<TaskForm userStoryId="u" onSubmit={onSubmit} onCancel={onCancel} />)

    fill("Description", "Champs et messages")
    fill("Supervisor Email", "a@example.com")
    await submit("Create Task")
    expect(await screen.findByText("Title is required")).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fill("Task Title", "Écrire le formulaire")
    await submit("Create Task")
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())

    cleanup()
    onSubmit.mockReset()
    const task = {
      _id: "t",
      title: "Écrire le formulaire",
      description: "Champs et messages",
      userStoryId: "u",
      assignedId: { email: "a@example.com" },
    } as never
    render(
      <TaskForm
        userStoryId="u"
        task={task}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    )
    fill("Task Title", "")
    await submit("Update Task")
    expect(await screen.findByText("Title is required")).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("réunion : refuse un titre et une date vides", async () => {
    render(
      <MeetingForm
        projectId="p"
        referenceOptions={[]}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    )

    await submit("Plan meeting")
    expect(await screen.findByText("The title is required")).toBeTruthy()
    expect(screen.getByText("The date is required")).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fill("Meeting title", "Point d'avancement")
    fill("Planned date", "2027-02-01T10:00")
    await submit("Plan meeting")
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  })

  it("rapport : refuse l'envoi sans fichier et affiche un message", async () => {
    const { container } = render(
      <ReportForm onSubmit={onSubmit} onCancel={onCancel} />,
    )

    await submit("Upload Report")
    expect(
      await screen.findByText("Please select a PDF file to upload."),
    ).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    const file = new File(["%PDF"], "rapport.pdf", { type: "application/pdf" })
    await userEvent.upload(
      container.querySelector<HTMLInputElement>('input[type="file"]')!,
      file,
    )
    await submit("Upload Report")
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  })
})
