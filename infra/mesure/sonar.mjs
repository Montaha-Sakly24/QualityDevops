// Pilote de SonarQube pour le service d'analyse (infra/mesure/compose.yaml).
//   node sonar.mjs prepare  : attend le serveur, remplace le mot de passe admin par une
//                             valeur aléatoire, crée un jeton d'analyse, autorise la lecture anonyme.
//   node sonar.mjs export   : attend la fin du traitement de l'analyse, puis écrit les rapports
//                             (SonarQube, npm audit, Gitleaks) et une synthèse dans /out/$OUT/.
// Aucun secret n'est versionné : le mot de passe et le jeton n'existent que dans le volume
// éphémère « work » et disparaissent avec « docker compose down -v ».

import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const URL_ = process.env.SONAR_URL ?? 'http://sonarqube:9000';
const PROJECT = 'pfe-tracker';
const WORK = '/work';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, { method = 'GET', auth, body } = {}) {
  const headers = {};
  if (auth) headers.Authorization = 'Basic ' + Buffer.from(auth).toString('base64');
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  const res = await fetch(URL_ + path, { method, headers, body: body && new URLSearchParams(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
  return text ? JSON.parse(text) : {};
}

async function waitUp() {
  for (let i = 0; i < 180; i++) {
    try {
      const s = await api('/api/system/status');
      if (s.status === 'UP') return s.version;
    } catch { /* serveur pas encore prêt */ }
    await sleep(2000);
  }
  throw new Error('SonarQube ne répond pas après 6 minutes');
}

async function prepare() {
  const version = await waitUp();
  const password = randomBytes(18).toString('base64url') + 'Aa1!';
  await api('/api/users/change_password', {
    method: 'POST', auth: 'admin:admin',
    body: { login: 'admin', previousPassword: 'admin', password },
  });
  const admin = `admin:${password}`;
  const { token } = await api('/api/user_tokens/generate', {
    method: 'POST', auth: admin, body: { name: 'mesure', type: 'USER_TOKEN' },
  });
  // Lecture sans compte, pour consulter les résultats sur http://localhost:9000 après la mesure.
  await api('/api/settings/set', { method: 'POST', auth: admin, body: { key: 'sonar.forceAuthentication', value: 'false' } });
  writeFileSync(`${WORK}/token`, token);
  writeFileSync(`${WORK}/sonarqube-version`, version);
  console.log(`SonarQube ${version} prêt`);
}

async function paginate(path, key, auth) {
  const all = [];
  for (let p = 1; ; p++) {
    const page = await api(`${path}&ps=500&p=${p}`, { auth });
    all.push(...page[key]);
    const total = page.paging?.total ?? page.total ?? 0;
    if (all.length >= total || page[key].length === 0 || all.length >= 10000) return all;
  }
}

// SonarQube renvoie les notes en nombre (1.0 = A ... 5.0 = E).
const note = (v) => (v == null ? null : 'ABCDE'[Math.round(Number(v)) - 1]);

const readJson = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8') || 'null') : null);

async function exportReports() {
  const auth = readFileSync(`${WORK}/token`, 'utf8') + ':';
  const ref = process.env.REF, out = `/out/${process.env.OUT}`;
  const commit = readFileSync(`${WORK}/commit`, 'utf8').trim();

  // Attente du traitement de l'analyse par le serveur (Compute Engine).
  const task = readFileSync(`${WORK}/scannerwork/report-task.txt`, 'utf8').match(/ceTaskId=(\S+)/)[1];
  for (;;) {
    const { task: t } = await api(`/api/ce/task?id=${task}`, { auth });
    if (t.status === 'SUCCESS') break;
    if (t.status === 'FAILED' || t.status === 'CANCELED') throw new Error(`Analyse ${t.status}`);
    await sleep(2000);
  }

  const available = new Set((await api('/api/metrics/search?ps=500', { auth })).metrics.map((m) => m.key));
  const wanted = [
    'ncloc', 'lines', 'files', 'classes', 'functions', 'statements', 'complexity', 'cognitive_complexity',
    'comment_lines_density', 'duplicated_lines_density', 'duplicated_blocks', 'coverage',
    'bugs', 'vulnerabilities', 'code_smells', 'security_hotspots', 'security_hotspots_reviewed',
    'reliability_rating', 'security_rating', 'sqale_rating', 'security_review_rating',
    'sqale_index', 'sqale_debt_ratio',
    'software_quality_reliability_issues', 'software_quality_security_issues',
    'software_quality_maintainability_issues', 'software_quality_reliability_rating',
    'software_quality_security_rating', 'software_quality_maintainability_rating',
  ].filter((k) => available.has(k));
  const { component } = await api(`/api/measures/component?component=${PROJECT}&metricKeys=${wanted.join(',')}`, { auth });
  const m = Object.fromEntries(component.measures.map((x) => [x.metric, x.value]));

  // Mesures par fichier et paires de blocs dupliqués : elles servent aux points chauds de la
  // phase Analyze (fichiers mal notés croisés avec les fichiers souvent modifiés).
  const fileMetrics = ['ncloc', 'duplicated_blocks', 'duplicated_lines', 'complexity', 'cognitive_complexity',
    'bugs', 'code_smells', 'vulnerabilities'].filter((k) => available.has(k));
  const files = await paginate(`/api/measures/component_tree?component=${PROJECT}&qualifiers=FIL&metricKeys=${fileMetrics.join(',')}`, 'components', auth);
  // Un même groupe est renvoyé une fois par fichier concerné : on ne garde que les groupes distincts.
  const duplications = [], seenGroups = new Set();
  for (const f of files) {
    const blocks = Number(f.measures.find((x) => x.metric === 'duplicated_blocks')?.value ?? 0);
    if (!blocks) continue;
    const d = await api(`/api/duplications/show?key=${encodeURIComponent(f.key)}`, { auth });
    for (const g of d.duplications) {
      const group = g.blocks.map((b) => ({ fichier: d.files[b._ref].key.split(':').pop(), debut: b.from, lignes: b.size }));
      const key = group.map((b) => `${b.fichier}:${b.debut}:${b.lignes}`).sort().join('|');
      if (seenGroups.has(key)) continue;
      seenGroups.add(key);
      duplications.push(group);
    }
  }

  const issues = await paginate(`/api/issues/search?componentKeys=${PROJECT}&issueStatuses=OPEN,CONFIRMED`, 'issues', auth);
  const hotspots = await paginate(`/api/hotspots/search?projectKey=${PROJECT}`, 'hotspots', auth);

  // Regroupement par caractéristique ISO 5055 (qualité logicielle impactée selon SonarQube).
  const bySq = {}, byRule = {};
  for (const i of issues) {
    for (const imp of i.impacts ?? []) {
      bySq[imp.softwareQuality] ??= { total: 0 };
      bySq[imp.softwareQuality].total++;
      bySq[imp.softwareQuality][imp.severity] = (bySq[imp.softwareQuality][imp.severity] ?? 0) + 1;
    }
    const r = (byRule[i.rule] ??= { rule: i.rule, message: i.message, qualities: new Set(), severity: i.severity, count: 0, files: new Set() });
    r.count++; r.files.add(i.component.split(':').pop());
    (i.impacts ?? []).forEach((imp) => r.qualities.add(imp.softwareQuality));
  }
  for (const h of hotspots) {
    const r = (byRule[h.ruleKey] ??= { rule: h.ruleKey, message: h.message, qualities: new Set(['SECURITY_HOTSPOT']), severity: h.vulnerabilityProbability, count: 0, files: new Set() });
    r.count++; r.files.add(h.component.split(':').pop());
  }

  // Rattachement aux CWE : l'API ne publie pas le champ securityStandards ; les CWE sont relevés
  // dans la fiche de chaque règle (« CWE-n » cités dans sa description), puis comparés à la liste
  // des CWE de l'ISO 5055 (iso5055-cwe.json).
  const iso = JSON.parse(readFileSync('/mesure/iso5055-cwe.json', 'utf8'));
  const isoCats = ['RELIABILITY', 'SECURITY', 'MAINTAINABILITY', 'PERFORMANCE_EFFICIENCY'];
  const cweIso = Object.fromEntries(isoCats.map((c) => [c, { regles: 0, occurrences: 0 }]));
  for (const r of Object.values(byRule)) {
    const { rule } = await api(`/api/rules/show?key=${encodeURIComponent(r.rule)}`, { auth });
    const text = JSON.stringify(rule.descriptionSections ?? []) + (rule.htmlDesc ?? '');
    r.cwe = [...new Set([...text.matchAll(/CWE-(\d+)/g)].map((x) => +x[1]))].sort((a, b) => a - b);
    r.iso = isoCats.filter((c) => r.cwe.some((n) => iso[c].includes(n)));
    for (const c of r.iso) { cweIso[c].regles++; cweIso[c].occurrences += r.count; }
  }

  // Second niveau : correspondance justifiée (correspondance-cwe.json) pour des constats qui ne
  // citent pas de CWE. Chaque CWE doit appartenir à la caractéristique annoncée.
  const corr = JSON.parse(readFileSync('/mesure/correspondance-cwe.json', 'utf8'));
  for (const c of [...corr.regles, ...corr.metriques]) {
    if (!iso[c.caracteristique]?.includes(c.cwe)) throw new Error(`CWE-${c.cwe} absente de ${c.caracteristique} dans iso5055-cwe.json`);
  }
  const cweCorr = JSON.parse(JSON.stringify(cweIso));
  const detailCorr = [];
  for (const c of corr.regles) {
    const r = byRule[c.regle];
    const n = r && !r.iso.includes(c.caracteristique) ? r.count : 0;
    if (r) (r.isoCorr ??= []).push(`${c.caracteristique}(correspondance CWE-${c.cwe})`);
    cweCorr[c.caracteristique].occurrences += n;
    detailCorr.push({ source: c.regle, cwe: c.cwe, caracteristique: c.caracteristique, occurrences: n });
  }
  for (const c of corr.metriques) {
    const n = Number(m[c.metrique] ?? 0);
    cweCorr[c.caracteristique].occurrences += n;
    detailCorr.push({ source: c.metrique, cwe: c.cwe, caracteristique: c.caracteristique, occurrences: n });
  }

  // Faux positifs documentés (faux-positifs.json) : comptés à part, jamais retirés de la mesure brute.
  const fps = JSON.parse(readFileSync('/mesure/faux-positifs.json', 'utf8'));
  const isFp = (i) => fps.some((f) => f.regle === i.rule && i.component.endsWith(':' + f.fichier));
  const fpBugs = issues.filter((i) => i.type === 'BUG' && isFp(i)).length;

  const kloc = Number(m.ncloc) / 1000;
  const density = Object.fromEntries(Object.entries(bySq).map(([k, v]) => [k, +(v.total / kloc).toFixed(2)]));

  const audits = Object.fromEntries(['backend-main', 'frontend-main'].map((p) => {
    const a = readJson(`${WORK}/npm-audit-${p}.json`);
    return [p, a?.metadata?.vulnerabilities ?? null];
  }));
  const leaksFiles = readJson(`${WORK}/gitleaks-fichiers.json`) ?? [];
  const leaksHist = readJson(`${WORK}/gitleaks-historique.json`) ?? [];

  const hsReviewed = hotspots.filter((h) => h.status === 'REVIEWED').length;
  const synthese = {
    reference: { tag: ref, commit, date: new Date().toISOString() },
    outils: {
      sonarqube: readFileSync(`${WORK}/sonarqube-version`, 'utf8'),
      gitleaks: 'v8.28.0', npm: 'npm audit (node 22.17.0)',
    },
    taille: { ncloc: +m.ncloc, fichiers: +m.files, fonctions: +m.functions, classes: m.classes ? +m.classes : null },
    contrat: {
      M1_vulnerabilites: +m.vulnerabilities, M1_note_securite: note(m.security_rating),
      M2_npm_audit_high_critical: Object.fromEntries(Object.entries(audits).map(([p, v]) => [p, v ? v.high + v.critical : null])),
      M3_secrets: { fichiers: leaksFiles.length, historique: leaksHist.length },
      M5_hotspots: { total: hotspots.length, revus: hsReviewed, pourcentage_revus: hotspots.length ? +(100 * hsReviewed / hotspots.length).toFixed(1) : 100 },
      M8_bugs: +m.bugs, M8_bugs_hors_faux_positifs: +m.bugs - fpBugs, M8_note_fiabilite: note(m.reliability_rating),
      M9_couverture: m.coverage != null ? +m.coverage : 0,
    },
    modes_sonarqube: {
      standard: { bugs: +m.bugs, vulnerabilites: +m.vulnerabilities, code_smells: +m.code_smells,
        note_fiabilite: note(m.reliability_rating), note_securite: note(m.security_rating), note_maintenabilite: note(m.sqale_rating) },
      mqr: { fiabilite: +m.software_quality_reliability_issues, securite: +m.software_quality_security_issues,
        maintenabilite: +m.software_quality_maintainability_issues,
        note_fiabilite: note(m.software_quality_reliability_rating), note_securite: note(m.software_quality_security_rating),
        note_maintenabilite: note(m.software_quality_maintainability_rating) },
      remarque: 'Le contrat utilise le mode standard. Le mode MQR compte une violation par qualité impactée : une même règle peut toucher fiabilité et maintenabilité.',
    },
    faux_positifs: { documentes: fps, bugs_concernes: fpBugs },
    iso5055: {
      niveau_automatique: {
        definition: 'Règles SonarQube qui citent elles-mêmes une CWE de la liste ISO 5055',
        par_caracteristique: cweIso,
        densite_par_kloc: Object.fromEntries(isoCats.map((c) => [c, +(cweIso[c].occurrences / kloc).toFixed(2)])),
      },
      niveau_correspondance: {
        definition: 'Niveau automatique + correspondances justifiées de correspondance-cwe.json',
        par_caracteristique: Object.fromEntries(isoCats.map((c) => [c, cweCorr[c].occurrences])),
        densite_par_kloc: Object.fromEntries(isoCats.map((c) => [c, +(cweCorr[c].occurrences / kloc).toFixed(2)])),
        detail: detailCorr,
      },
      note: 'Les notes A à E de SonarQube ne sont pas des mesures ISO 5055 : seules les violations rattachées à une CWE de la liste le sont.',
      violations_par_qualite: bySq,
      densite_par_kloc: density,
      performance: 'SonarQube ne classe aucune règle en efficacité de performance : non mesurée par cet outil',
    },
    maintenabilite: {
      dette_minutes: +m.sqale_index, ratio_dette_pct: +m.sqale_debt_ratio, note: note(m.sqale_rating),
      duplication_pct: +m.duplicated_lines_density, complexite_cyclomatique: +m.complexity,
      complexite_cognitive: +m.cognitive_complexity, code_smells: +m.code_smells,
    },
    npm_audit: audits,
  };

  mkdirSync(`${out}/iso5055`, { recursive: true });
  const w = (f, d) => writeFileSync(`${out}/iso5055/${f}`, typeof d === 'string' ? d : JSON.stringify(d, null, 2) + '\n');
  w('synthese.json', synthese);
  w('sonarqube-mesures.json', component);
  w('sonarqube-issues.json', issues);
  w('sonarqube-hotspots.json', hotspots);
  for (const p of ['backend-main', 'frontend-main']) w(`npm-audit-${p}.json`, readFileSync(`${WORK}/npm-audit-${p}.json`, 'utf8'));
  w('gitleaks-fichiers.json', leaksFiles);
  w('gitleaks-historique.json', leaksHist);
  const rows = Object.values(byRule).sort((a, b) => b.count - a.count)
    .map((r) => [r.rule, [...r.qualities].join('|'), r.severity, r.count, r.files.size,
      r.cwe.map((n) => 'CWE-' + n).join('|'), [...r.iso, ...(r.isoCorr ?? [])].join('|'), `"${r.message.replaceAll('"', "'")}"`].join(','));
  w('regles.csv', ['regle,qualite_sonarqube,severite,occurrences,fichiers,cwe,iso5055,exemple_message', ...rows].join('\n') + '\n');
  const fileRows = files.map((f) => {
    const v = Object.fromEntries(f.measures.map((x) => [x.metric, x.value]));
    return [f.key.split(':').pop(), ...fileMetrics.map((k) => v[k] ?? 0)].join(',');
  }).sort();
  w('fichiers.csv', [['fichier', ...fileMetrics].join(','), ...fileRows].join('\n') + '\n');
  w('duplications.json', duplications);

  console.log(JSON.stringify(synthese.contrat, null, 2));
  console.log(`Rapports écrits dans docs/mesures/${process.env.OUT}/iso5055/`);
}

const mode = process.argv[2];
await (mode === 'prepare' ? prepare() : mode === 'export' ? exportReports() : Promise.reject(new Error('mode inconnu')));
