import { readFileSync } from "node:fs"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"

// Usage : node scripts/measure/accessibilite.mjs docs/mesures/v0/web
const directory = process.argv[2]
if (!directory) throw new Error("Indiquer le dossier des six rapports axe-core.")

const screens = ["login", "projects", "sprints", "user-stories", "tasks", "meetings"]
const nameRules = new Set(["button-name", "link-name"])
const count = (rules, predicate) =>
  rules.filter(predicate).reduce((sum, rule) => sum + rule.nodes.length, 0)
const checksName = rule => nameRules.has(rule.id)

const rows = screens.map(screen => {
  const file = join(directory, screen + ".axe.json.gz")
  const report = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8"))
  const named = count(report.passes, checksName)
  const unnamed = count(report.violations, checksName)
  if (!named && !unnamed) throw new Error("Aucun bouton ou lien évalué sur " + screen)
  return {
    screen,
    critical: count(report.violations, rule => rule.impact === "critical"),
    serious: count(report.violations, rule => rule.impact === "serious"),
    named,
    evaluated: named + unnamed,
    inconclusive: count(report.incomplete, checksName),
  }
})

console.table(rows)
const sum = key => rows.reduce((total, row) => total + row[key], 0)
const ratio = (100 * sum("named") / sum("evaluated")).toFixed(2)
console.log(`M17 : ${sum("critical")} critical, ${sum("serious")} serious`)
console.log(`M18 : ${sum("named")}/${sum("evaluated")} (${ratio} %), ${sum("inconclusive")} à vérifier manuellement`)
