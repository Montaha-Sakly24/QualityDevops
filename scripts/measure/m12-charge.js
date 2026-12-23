// M12, disponibilité : taux d'erreurs 5xx avec 50 utilisateurs simultanés pendant 60 s (cible : 0 %).
//
// Prérequis : le staging tourne (scripts/deploy.sh <version>). Depuis la racine du dépôt :
//   docker run --rm --network pfe-staging_default -v "${PWD}:/repo" -w /repo -e VERSION=<version> grafana/k6:1.4.2 run scripts/measure/m12-charge.js
// Résultat : docs/mesures/v1/m12-charge.json. Code de sortie différent de 0 si la cible n'est pas atteinte.
//
// Le test crée ses propres comptes de test sur le staging : ne pas le lancer ailleurs.

import http from "k6/http"
import { check, sleep } from "k6"
import { Counter, Rate } from "k6/metrics"

const BASE = `${__ENV.BASE_URL || "http://frontend:8080"}/api`
const USERS = 50
const DURATION = "60s"
const PASSWORD = "test-de-charge"

const m12 = new Rate("m12_erreurs_5xx")
const requests = new Counter("m12_requetes")
// Requêtes sans réponse (serveur arrêté, délai dépassé) : elles n'ont pas de code 5xx,
// mais elles rendraient un résultat de 0 % trompeur.
const noResponse = new Rate("m12_sans_reponse")

export const options = {
  scenarios: {
    utilisateurs: { executor: "constant-vus", vus: USERS, duration: DURATION },
  },
  setupTimeout: "120s",
  thresholds: {
    m12_erreurs_5xx: ["rate==0"],
    m12_sans_reponse: ["rate==0"],
    checks: ["rate==1"],
  },
}

const params = (token) => ({
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
})
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString()

function create(path, body, token) {
  const response = http.post(`${BASE}${path}`, JSON.stringify(body), params(token))
  if (response.status >= 300) {
    throw new Error(`Préparation : ${path} répond ${response.status} ${response.body}`)
  }
  return response.json()
}

// Prépare un compte et un projet par utilisateur. Ces requêtes ne comptent pas dans M12.
export function setup() {
  const run = Date.now()
  const signup = (name, role) => {
    const email = `charge-${run}-${name}@test.local`
    create("/auth/signup", { firstName: name, lastName: "Charge", email, password: PASSWORD, role })
    const { token, user } = create("/auth/login", { email, password: PASSWORD })
    return { email, token, id: user._id }
  }
  const academic = signup("universite", "ENCADRANT_UNIVERSITAIRE")
  const company = signup("entreprise", "ENCADRANT_ENTREPRISE")

  const accounts = []
  for (let i = 1; i <= USERS; i++) {
    const { email, token } = signup(`etudiant${i}`, "ETUDIANT")
    create("/projects", {
      title: `Projet ${i}`,
      description: "Test de charge",
      academicSupervisor: academic.id,
      companySupervisor: company.id,
      startDate: inDays(1),
      endDate: inDays(90),
    }, token)
    accounts.push(email)
  }
  return accounts
}

function send(name, method, path, body, token) {
  const response = http.request(method, `${BASE}${path}`, body && JSON.stringify(body), {
    ...params(token),
    tags: { name },
    // Plus court que les 30 s laissées par k6 en fin de test : une requête bloquée est comptée, pas abandonnée.
    timeout: "10s",
  })
  requests.add(1)
  m12.add(response.status >= 500)
  noResponse.add(response.status === 0)
  check(response, { "réponse 2xx": (r) => r.status >= 200 && r.status < 300 })
  return response
}

// Une visite : connexion, tableau de bord, projets, réunions, puis création d'un sprint.
export default function (accounts) {
  const email = accounts[__VU - 1]
  const login = send("connexion", "POST", "/auth/login", { email, password: PASSWORD })
  if (login.status !== 200) return sleep(1)
  const token = login.json("token")

  send("tableau de bord", "GET", "/dashboard/overview", null, token)
  send("projets actifs", "GET", "/dashboard/active-projects", null, token)
  sleep(1)
  const project = send("mon projet", "GET", "/projects/my-project", null, token)
  send("réunions", "GET", "/meetings", null, token)
  sleep(1)
  const projectId = (String(project.body).match(/"_id":"([0-9a-f]{24})"/) || [])[1]
  send("création de sprint", "POST", "/sprints", {
    title: `Sprint ${__ITER + 1}`,
    startDate: inDays(2),
    endDate: inDays(20),
    order: __ITER + 1,
    projectId,
  }, token)
  sleep(1)
}

export function handleSummary({ metrics }) {
  const value = (name, key) => metrics[name]?.values[key] ?? null
  const percent = (rate) => (rate === null ? null : Number((rate * 100).toFixed(3)))
  const result = {
    metrique: "M12",
    date: new Date().toISOString(),
    version: __ENV.VERSION || "non précisée",
    utilisateurs: USERS,
    duree: DURATION,
    requetes: value("m12_requetes", "count"),
    erreurs_5xx_pct: percent(value("m12_erreurs_5xx", "rate")),
    sans_reponse_pct: percent(value("m12_sans_reponse", "rate")),
    reponses_2xx_pct: percent(value("checks", "rate")),
    conforme: Object.values(metrics).every((m) =>
      Object.values(m.thresholds || {}).every((t) => t.ok),
    ) && value("m12_requetes", "count") > 0,
  }
  const json = JSON.stringify(result, null, 2) + "\n"
  return { stdout: json, [__ENV.OUT || "docs/mesures/v1/m12-charge.json"]: json }
}
