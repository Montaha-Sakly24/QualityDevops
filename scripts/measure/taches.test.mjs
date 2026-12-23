// Après le build du frontend : node --test scripts/measure/taches.test.mjs
import assert from "node:assert/strict"
import { test } from "node:test"
import { resolve } from "node:path"
import { chromium } from "playwright-core"

const student = { _id: "student", role: "ETUDIANT", email: "john@example.com" }
const supervisor = { _id: "teacher", role: "ENCADRANT_UNIVERSITAIRE" }
const story = { _id: "story", title: "User login", priority: 1 }
const task = {
  _id: "task", title: "Login form", description: "Build the form", estimatedHours: 2,
  userStoryId: story._id, status: "INPROGRESS", assignedId: supervisor,
}

test("Tâches : clavier, validation et enregistrement", async t => {
  const binary = process.env.CHROME_PATH ? null : (await import("@sparticuz/chromium")).default
  const browser = await chromium.launch(binary
    ? { executablePath: await binary.executablePath(), args: binary.args }
    : { executablePath: process.env.CHROME_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.addInitScript(user => {
    localStorage.setItem("user", JSON.stringify(user))
    localStorage.setItem("token", "test")
  }, student)

  // Les créations et les modifications restent dans le navigateur.
  let lookups = 0
  let saveStatus = 500
  const saves = []
  await page.route("**/*", route => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const reply = (data, status = 200) => route.fulfill({ status, json: { data } })
    if (pathname.startsWith("/assets/") || pathname === "/tasks") {
      const file = pathname === "/tasks" ? "index.html" : pathname.slice(1)
      return route.fulfill({ path: resolve("frontend-main/dist", file) })
    }
    if (pathname === "/api/user-stories/story") return reply(story)
    if (pathname === "/api/tasks/userStory/story") return reply([task])
    if (pathname === "/api/validation/task/task") return reply([])
    if (pathname.startsWith("/api/auth/users/by-email/")) {
      lookups++
      if (pathname.includes("missing@")) return reply(null, 404)
      if (pathname.includes("offline@")) return reply(null, 500)
      return reply(pathname.includes("john@") ? student : supervisor)
    }
    if (pathname === "/api/tasks" || pathname === "/api/tasks/task") {
      saves.push({ method: request.method(), data: request.postDataJSON() })
      return reply(task, saveStatus)
    }
    return route.abort()
  })

  await page.goto("http://localhost/tasks?userStoryId=story")
  const card = page.getByText(task.title, { exact: true })
  await card.waitFor()
  const group = page.getByRole("group", { name: "Filter tasks by status" })
  const filters = group.getByRole("button")
  assert.equal(await filters.count(), 4)
  await filters.first().focus()
  for (const [index, visible] of [true, false, true, false].entries()) {
    if (index) await page.keyboard.press("Tab")
    const filter = filters.nth(index)
    assert(await filter.evaluate(el => el === document.activeElement))
    await page.keyboard.press(index % 2 ? "Space" : "Enter")
    assert.equal(await filter.getAttribute("aria-pressed"), "true")
    assert.equal(await group.getByRole("button", { pressed: true }).count(), 1)
    assert.equal(await card.isVisible(), visible)
  }

  await filters.first().press("Enter")
  const status = page.getByRole("combobox", { name: /Status of task/ })
  await status.press("Enter")
  await page.getByRole("listbox").waitFor()
  await page.keyboard.press("Escape")
  await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "combobox")
  assert(await status.evaluate(el => el === document.activeElement))
  await page.keyboard.press("Tab")
  assert.equal(await page.evaluate(() => document.activeElement.title), "View Workflow History")

  await page.getByRole("button", { name: "New Task" }).press("Enter")
  const dialog = page.getByRole("dialog")
  const email = dialog.getByLabel("Supervisor Email")
  const submit = dialog.getByRole("button", { name: "Create Task" })
  await dialog.getByLabel("Task Title").fill("New form")
  await dialog.getByLabel("Description").fill("Keyboard input")
  await dialog.getByLabel("Estimated Hours").fill("3")
  for (const [user, message] of [
    ["john", "Select a university"],
    ["missing", "No user found"],
    ["offline", "Could not verify"],
  ]) {
    await email.fill(user + "@example.com")
    await submit.press("Enter")
    await dialog.getByText(message).waitFor()
    assert.equal(saves.length, 0)
  }
  await email.fill("teacher@example.com")
  await submit.press("Enter")
  await dialog.getByText("Could not save the task").waitFor()
  assert.equal(await email.getAttribute("aria-invalid"), "false")
  saveStatus = 403
  await submit.press("Enter")
  await dialog.getByText("You do not have permission").waitFor()
  saveStatus = 201
  await submit.press("Enter")
  await dialog.waitFor({ state: "detached" })
  assert.deepEqual(saves[2], {
    method: "POST",
    data: { title: "New form", description: "Keyboard input", estimatedHours: 3,
      userStoryId: story._id, assignedId: supervisor._id },
  })
  saveStatus = 200
  await page.getByTitle("Edit", { exact: true }).press("Enter")
  await email.fill("teacher@example.com")
  await dialog.getByRole("button", { name: "Update Task" }).press("Enter")
  await dialog.waitFor({ state: "detached" })
  assert.equal(saves.length, 4)
  assert.equal(saves[3].method, "PUT")
  assert.equal(saves[3].data.assignedId, supervisor._id)
  assert.equal(lookups, 7)
})
