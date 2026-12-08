import { spawn, spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { mkdirSync, writeFileSync } from "node:fs"
import { createServer } from "node:net"
import { resolve } from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import { gzipSync } from "node:zlib"
import { AxePuppeteer } from "@axe-core/puppeteer"
import chromium from "@sparticuz/chromium"
import lighthouse from "lighthouse"
import desktop from "lighthouse/core/config/desktop-config.js"
import { MongoMemoryServer } from "mongodb-memory-server"
import puppeteer from "puppeteer-core"
import { baselinePath } from "./baseline.mjs"
import { measureOperability } from "./operabilite.mjs"

const { root, sha } = baselinePath(process.argv[2])
const output = resolve(process.argv[3] ?? "docs/mesures/v0/web")
const operabilityOnly = process.argv[4] === "m14"
const runs = operabilityOnly ? 3 : Number(process.argv[4] ?? 3)
if (![1, 3, 5].includes(runs)) throw new Error("Nombre de passages attendu : 1, 3 ou 5.")

const routes = {
  "/login": "Login",
  "/projects": "Sample Project",
  "/sprints": "Sprint 1",
  "/user-stories": "As a user, I want to login",
  "/tasks": "Implement login form",
  "/meetings": "Sprint Planning Meeting",
}
const categories = ["performance", "accessibility", "best-practices", "seo"]
const baseUrl = "http://localhost:4173"
const mongoVersion = "7.0.28"
const backend = resolve(root, "backend-main")
const frontend = resolve(root, "frontend-main")
const processes = []
let mongo
let browser

function run(command, args, cwd, env = process.env) {
  return spawnSync(command, args, { cwd, env, encoding: "utf8" })
}

// Version asynchrone : pendant l'initialisation, la boucle d'événements doit rester libre pour
// lire la sortie de mongod, sinon mongod se bloque en écriture (constaté sous Linux).
function runAsync(command, args, cwd, env) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { cwd, env })
    let stdout = "", stderr = ""
    child.stdout.on("data", chunk => { stdout += chunk })
    child.stderr.on("data", chunk => { stderr += chunk })
    child.on("error", fail)
    child.on("close", status => done({ status, stdout, stderr }))
  })
}

function loggedCommand(command, args, cwd, file, env) {
  const result = run(command, args, cwd, env)
  const log = result.stdout + result.stderr
  writeFileSync(resolve(output, file), log)
  if (result.error) throw result.error
  return { status: result.status, log }
}

function start(command, args, cwd, env) {
  const child = spawn(command, args, { cwd, env, stdio: ["ignore", "inherit", "inherit"] })
  processes.push({ child, closed: once(child, "close") })
}

async function ensurePortIsFree(port) {
  const probe = createServer()
  probe.listen(port)
  await once(probe, "listening")
  await new Promise((done, fail) => probe.close(error => error ? fail(error) : done()))
}

async function waitForHttp(url) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return
    } catch {}
    await delay(500)
  }
  throw new Error(`Le serveur n'a pas répondu sur ${url}.`)
}

async function login(page) {
  await page.goto(baseUrl + "/login")
  await page.type('input[name="email"]', "john@example.com")
  await page.type('input[name="password"]', "password123")
  const [response] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/api/auth/login"),
    page.click('button[type="submit"]'),
  ])
  if (!response.ok()) throw new Error(`Connexion du compte de démonstration : HTTP ${response.status()}.`)
  await page.waitForFunction(() => Boolean(localStorage.getItem("token")) && location.pathname !== "/login")
}

async function fixtureRoutes(browser) {
  const context = await browser.createBrowserContext()
  try {
    const page = await context.newPage()
    await login(page)
    const { projectId, sprintId, storyId } = await page.evaluate(async () => {
      async function data(path) {
        const response = await fetch("/api" + path, {
          headers: { Authorization: "Bearer " + localStorage.getItem("token") },
        })
        if (!response.ok) throw new Error(`Données de démonstration : HTTP ${response.status} sur ${path}.`)
        return (await response.json()).data
      }
      const project = await data("/projects/my-project")
      const [sprint] = await data(`/sprints/project/${project._id}`)
      const [story] = await data(`/user-stories?sprintId=${sprint._id}`)
      return { projectId: project._id, sprintId: sprint._id, storyId: story._id }
    })
    return {
      "/sprints": "?projectId=" + projectId,
      "/user-stories": `?sprintId=${sprintId}&projectId=${projectId}`,
      "/tasks": "?userStoryId=" + storyId,
      "/meetings": "?projectId=" + projectId,
    }
  } finally {
    await context.close()
  }
}

function writeJson(file, value, compressed = false) {
  const data = JSON.stringify(value, null, 2) + "\n"
  writeFileSync(resolve(output, file), compressed ? gzipSync(data, { level: 9 }) : data)
}

function median(values) {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
}

async function verifyPage(page, route, title) {
  await page.waitForFunction(expected => document.body.innerText.includes(expected), {}, title)
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15000 })
  const body = await page.evaluate(() => document.body.innerText)
  if (new URL(page.url()).pathname !== route ||
      (route !== "/login" && /Error loading|Loading (project|projects|your data)/i.test(body))) {
    throw new Error(`L'écran ${route} n'a pas atteint son état attendu (${page.url()}).`)
  }
}

async function audit(page, route, title, query, runNumber, errors) {
  const url = baseUrl + route + query
  const { lhr } = await lighthouse(url, {
    onlyCategories: categories,
    disableStorageReset: true,
    logLevel: "error",
  }, desktop, page)
  if (lhr.runtimeError || lhr.finalDisplayedUrl !== url) {
    throw new Error(`Échec Lighthouse sur ${route} : ${lhr.runtimeError?.message ?? lhr.finalDisplayedUrl}.`)
  }
  await verifyPage(page, route, title)
  const scores = Object.fromEntries(categories.map(category => {
    const score = lhr.categories[category].score
    if (score === null) throw new Error(`Score ${category} absent sur ${route}.`)
    return [category, Math.round(score * 100)]
  }))
  const prefix = route.slice(1) + "-" + runNumber
  writeJson(prefix + ".lighthouse.json.gz", lhr, true)

  let axe
  if (runNumber === 1) {
    const result = await new AxePuppeteer(page).analyze()
    writeJson(route.slice(1) + ".axe.json.gz", result, true)
    axe = {
      version: result.testEngine.version,
      violations: result.violations.map(({ id, impact, nodes }) => ({ id, impact, elements: nodes.length })),
    }
  }
  console.log(`${route} ${runNumber}/${runs} ${JSON.stringify(scores)}`)
  return {
    lighthouseVersion: lhr.lighthouseVersion,
    scores,
    metrics: Object.fromEntries(["first-contentful-paint", "largest-contentful-paint", "total-blocking-time",
      "speed-index", "cumulative-layout-shift"].map(id => [id, lhr.audits[id].numericValue ?? null])),
    finalUrl: lhr.finalDisplayedUrl,
    warnings: lhr.runWarnings,
    erreursNavigateur: [...errors],
    axe,
  }
}

async function runWebAudits() {
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || await chromium.executablePath(),
    args: chromium.args, headless: "shell" })
  const results = {}
  const queries = await fixtureRoutes(browser)
  for (const [route, title] of Object.entries(routes)) {
    const samples = []
    for (let runNumber = 1; runNumber <= runs; runNumber++) {
      const context = await browser.createBrowserContext()
      try {
        const page = await context.newPage()
        if (route !== "/login") await login(page)
        const errors = []
        page.on("pageerror", error => errors.push(error.message))
        page.on("response", response => {
          const path = new URL(response.url()).pathname
          if (path.startsWith("/api/") && response.status() >= 400) errors.push(`HTTP ${response.status()} ${path}`)
        })
        samples.push(await audit(page, route, title, queries[route] ?? "", runNumber, errors))
      } finally {
        await context.close()
      }
    }
    results[route] = {
      medianScores: Object.fromEntries(categories.map(category => [category, median(samples.map(sample => sample.scores[category]))])),
      medianMetrics: Object.fromEntries(Object.keys(samples[0].metrics).map(id => {
        const values = samples.map(sample => sample.metrics[id])
        return [id, values.some(value => value === null) ? null : median(values)]
      })),
      axe: samples[0].axe,
      samples,
    }
  }
  return { navigateur: await browser.version(), lighthouse: results["/login"].samples[0].lighthouseVersion,
    accessibiliteM16: Object.values(results).reduce((sum, row) => sum + row.medianScores.accessibility, 0) / Object.keys(routes).length,
    resultats: results }
}

try {
  mkdirSync(output, { recursive: true })
  await ensurePortIsFree(3000)
  await ensurePortIsFree(4173)
  if (loggedCommand("npm", ["run", "build"], backend, "backend-build.log").status !== 0) {
    throw new Error("Le build backend a échoué ; voir backend-build.log.")
  }
  const frontendBuild = loggedCommand("npm", ["run", "build"], frontend, "frontend-build.log")
  if (frontendBuild.status !== 0 &&
      loggedCommand("npm", ["exec", "--offline", "--", "vite", "build"], frontend, "frontend-vite.log").status !== 0) {
    throw new Error("La compilation Vite pour l'audit a échoué ; voir frontend-vite.log.")
  }

  mongo = await MongoMemoryServer.create({
    binary: { version: mongoVersion },
    instance: { args: ["--nounixsocket", "--setParameter", "diagnosticDataCollectionEnabled=false"] },
  })
  const env = { ...process.env, NODE_ENV: "development", PORT: "3000",
    MONGODB_URI: mongo.getUri("pfe_baseline"), JWT_SECRET: randomBytes(32).toString("hex"),
    TS_NODE_COMPILER_OPTIONS: JSON.stringify({ module: "CommonJS" }) }
  const seed = await runAsync(process.execPath, ["-r", "ts-node/register", "src/util/seed.ts"], backend, env)
  if (seed.status !== 0 || !seed.stdout.includes("Database seeded successfully")) {
    throw new Error(`Initialisation de MongoDB impossible.\n${seed.stdout}${seed.stderr}`)
  }
  start(process.execPath, ["-r", "ts-node/register", "src/server.ts"], backend, env)
  start(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "localhost", "--port", "4173", "--strictPort"], frontend, env)
  await waitForHttp("http://localhost:3000/api-docs/json")
  await waitForHttp(baseUrl + "/login")

  if (operabilityOnly) {
    const report = { commit: sha, ...await measureOperability(baseUrl) }
    writeJson("m14-operabilite.json", report)
    console.log(JSON.stringify(report, null, 2))
  } else {
    writeJson("synthese-web.json", {
      commit: sha, node: process.version, mongodb: mongoVersion, profil: "Lighthouse Desktop",
      runs, frontendBuildExitCode: frontendBuild.status, ...await runWebAudits(),
    })
  }
} finally {
  await browser?.close()
  for (const { child } of processes) child.kill()
  await Promise.allSettled(processes.map(({ closed }) => closed))
  await mongo?.stop()
}
