import { createRequire } from "node:module"
import { chromium } from "playwright-core"

const require = createRequire(import.meta.url)

export async function measureOperability(baseUrl) {
  const binary = process.env.CHROME_PATH ? null : (await import("@sparticuz/chromium")).default
  const browser = await chromium.launch(binary
    ? { executablePath: await binary.executablePath(), args: binary.args }
    : { executablePath: process.env.CHROME_PATH })

  async function scenario(execute) {
    const page = await browser.newPage({ viewport: { width: 1365, height: 768 }, timezoneId: "UTC" })
    const steps = []
    async function click(locator, label) {
      await locator.click()
      steps.push(label)
    }

    try {
      await page.goto(baseUrl + "/login")
      await page.getByLabel("Email", { exact: true }).fill("john@example.com")
      await page.getByLabel("Password", { exact: true }).fill("password123")
      await click(page.getByRole("button", { name: "Login", exact: true }), "Login")
      await page.getByRole("heading", { name: "Dashboard", exact: true }).waitFor()
      const loginClicks = steps.length
      await execute(page, click)
      return {
        clicsDepuisConnexion: steps.length,
        clicsDepuisTableauDeBord: steps.length - loginClicks,
        actions: steps,
      }
    } finally {
      await page.context().close()
    }
  }

  async function openProjects(page, click) {
    await click(page.getByRole("button", { name: "Open sidebar" }), "Ouvrir le menu")
    await click(page.getByRole("navigation").getByText("Projects", { exact: true }), "Projects")
    await page.getByRole("link", { name: "Sample Project", exact: true }).waitFor()
  }

  try {
    const s1 = await scenario(async (page, click) => {
      await openProjects(page, click)
      await click(page.getByRole("link", { name: "Sample Project", exact: true }), "Sample Project")
      const currentSprint = page.getByRole("link", { name: "Sprint 1: Sprint 1", exact: true })
      await currentSprint.waitFor()
      await page.getByText("In Progress", { exact: true }).waitFor()
    })

    const s3 = await scenario(async (page, click) => {
      const project = page.getByRole("link", { name: "Sample Project", exact: true })
      await project.waitFor()
      const projectId = new URL(await project.getAttribute("href"), page.url()).searchParams.get("projectId")
      const meetings = page.getByRole("link", { name: /Meetings? for Sample Project$/ })
      if (await meetings.isVisible()) {
        await click(meetings, "Meetings depuis la carte du projet")
      } else {
        // Le tableau de bord de v0 ne propose pas encore ce lien.
        await openProjects(page, click)
        await click(page.getByTitle("Manage Meetings", { exact: true }), "Manage Meetings")
      }
      await click(page.getByRole("button", { name: "Plan meeting", exact: true }), "Ouvrir Plan meeting")
      const form = page.getByRole("dialog")
      const title = "Réunion de mesure M14"
      await form.getByLabel("Meeting title").fill(title)
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
      await form.getByLabel("Planned date").fill(tomorrow)
      const response = page.waitForResponse(result =>
        new URL(result.url()).pathname === "/api/meetings" && result.request().method() === "POST")
      await click(form.getByRole("button", { name: "Plan meeting", exact: true }), "Valider Plan meeting")
      const result = await response
      const status = result.status()
      if (status !== 201) throw new Error(`La création de la réunion a renvoyé HTTP ${status}.`)
      if (!projectId || result.request().postDataJSON().projectId !== projectId) {
        throw new Error("La réunion ne correspond pas au projet sélectionné.")
      }
      await form.waitFor({ state: "hidden" })
      await page.getByText(title, { exact: true }).waitFor()
    })

    return {
      outil: "Playwright " + require("playwright-core/package.json").version,
      navigateur: browser.version(),
      perimetre: "Étudiant, départ du tableau de bord, données de démonstration, saisie au clavier simulée sans clic de focus.",
      S1: { ...s1, verification: "Sprint 1 affiché avec le statut In Progress." },
      S3: { ...s3, verification: "HTTP 201 à la création, puis réunion affichée dans la liste." },
    }
  } finally {
    await browser.close()
  }
}
