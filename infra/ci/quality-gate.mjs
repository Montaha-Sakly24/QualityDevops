// Quality Gate de la CI : compare les rapports du service de mesure aux seuils du contrat
// (docs/contrat-qualite.md, section 4). Sort en erreur si un contrôle bloquant échoue.
//   node infra/ci/quality-gate.mjs <dossier des rapports> [dossier de l'état zéro]
//
// M5 et M8 portent sur le nouveau code. Le serveur SonarQube est éphémère et n'a pas d'historique :
// un constat est « nouveau » s'il dépasse le nombre de v0-baseline pour la même règle et le même fichier.
// M9 : lignes du backend ajoutées ou modifiées depuis le tag v0-baseline, d'après le rapport lcov de Jest.
// Non contrôlés ici : M10 (tests, job dédié), M13 et M7 (après déploiement sur le staging).

import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [rapports, v0 = 'docs/mesures/v0'] = process.argv.slice(2);
if (!rapports) throw new Error('Usage : node infra/ci/quality-gate.mjs <rapports> [v0]');

const lire = (...p) => JSON.parse(readFileSync(join(...p), 'utf8'));
const { transition, seuils } = lire(import.meta.dirname, 'quality-gate.json');
const { contrat } = lire(rapports, 'iso5055/synthese.json');
const web = lire(rapports, 'web/synthese-web.json');

// Nombre de constats par règle et par fichier.
const compter = (constats, regle) => {
  const n = new Map();
  for (const c of constats) {
    const cle = `${c[regle]} ${c.component.split(':').pop()}`;
    n.set(cle, (n.get(cle) ?? 0) + 1);
  }
  return n;
};
const nouveaux = (fichier, regle, filtre) => {
  const avant = compter(lire(v0, 'iso5055', fichier).filter(filtre), regle);
  const apres = compter(lire(rapports, 'iso5055', fichier).filter(filtre), regle);
  return [...apres].flatMap(([cle, n]) => (n > (avant.get(cle) ?? 0) ? [`${cle} (+${n - (avant.get(cle) ?? 0)})`] : []));
};

const m2 = Object.values(contrat.M2_npm_audit_high_critical);
if (m2.some((n) => n == null)) throw new Error('npm audit n\'a pas produit de résultat : M2 ne peut pas être évaluée.');
const totalM2 = m2.reduce((a, b) => a + b, 0);
const m3 = contrat.M3_secrets.fichiers + contrat.M3_secrets.historique;
const bugs = nouveaux('sonarqube-issues.json', 'rule', (i) => i.type === 'BUG');
const hotspots = nouveaux('sonarqube-hotspots.json', 'ruleKey', (h) => h.status !== 'REVIEWED');
const m17 = Object.values(web.resultats).flatMap((r) => r.axe.violations)
  .filter((x) => x.impact === 'critical').reduce((a, x) => a + x.elements, 0);

// Lignes exécutables par fichier : numéro de ligne -> nombre de passages pendant les tests.
const couverture = new Map();
let lignes;
for (const l of readFileSync(join(rapports, 'couverture/lcov.info'), 'utf8').split(/\r?\n/)) {
  if (l.startsWith('SF:')) couverture.set(l.slice(3).replaceAll('\\', '/'), (lignes = new Map()));
  else if (l.startsWith('DA:')) lignes.set(...l.slice(3).split(',').map(Number));
}
if (!couverture.size) throw new Error('Le rapport de couverture est vide : M9 ne peut pas être évaluée.');
const diff = execFileSync('git', ['-c', 'core.quotePath=false', 'diff', '--no-color', '--no-ext-diff', '-U0',
  '--relative=backend-main', '--src-prefix=a/', '--dst-prefix=b/', 'v0-baseline', '--', 'backend-main/src'],
{ encoding: 'utf8', maxBuffer: 1e8 });
const m9 = { total: 0, couvertes: 0, manquantes: [] };
let fichier;
for (const l of diff.split('\n')) {
  if (l.startsWith('+++ ')) fichier = l.slice(6).trim();
  const [, debut, nombre = 1] = l.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/) ?? [];
  for (let n = +debut; n < +debut + +nombre; n++) {
    const passages = couverture.get(fichier)?.get(n);
    if (passages === undefined) continue; // ligne non exécutable : commentaire, type, accolade
    m9.total++;
    if (passages) m9.couvertes++;
    else m9.manquantes.push(`${fichier}:${n}`);
  }
}
const totalM9 = m9.total ? (100 * m9.couvertes) / m9.total : 100;

const controles = [
  ['M1', 'Vulnérabilités du code (SonarQube)', contrat.M1_vulnerabilites, `${seuils.M1}`, contrat.M1_vulnerabilites <= seuils.M1, true],
  ['M2', 'Dépendances high ou critical (npm audit)', totalM2, `${seuils.M2}`, totalM2 <= seuils.M2, transition.M2_bloquant],
  ['M3', 'Secrets (Gitleaks)', m3, `${seuils.M3}`, m3 <= seuils.M3, true],
  ['M5', 'Nouveaux hotspots non revus (SonarQube)', hotspots.length, '0', hotspots.length === 0, true],
  ['M8', 'Nouveaux bugs (SonarQube)', bugs.length, '0', bugs.length === 0, true],
  ['M9', `Couverture du nouveau code backend (Jest), ${m9.couvertes} lignes sur ${m9.total}`, `${totalM9.toFixed(1)} %`, `≥ ${seuils.M9} %`, totalM9 >= seuils.M9, true],
  ['M16', 'Accessibilité Lighthouse, moyenne sur 6 écrans', +web.accessibiliteM16.toFixed(2), `≥ ${seuils.M16}`, web.accessibiliteM16 >= seuils.M16, true],
  ['M17', 'Violations critical (axe-core)', m17, `${seuils.M17}`, m17 <= seuils.M17, transition.M17_bloquant],
];

const etat = (ok, bloquant) => (ok ? '✅ conforme' : bloquant ? '❌ bloquant' : '⚠️ affiché, non bloquant (transition)');
const echecs = controles.filter(([, , , , ok, bloquant]) => !ok && bloquant);
const resume = [
  `## Quality Gate : ${echecs.length ? '❌ refusé' : '✅ accepté'}`, '',
  '| Mesure | Contrôle | Valeur | Seuil | Résultat |', '|---|---|---|---|---|',
  ...controles.map(([id, nom, valeur, seuil, ok, bloquant]) => `| ${id} | ${nom} | ${valeur} | ${seuil} | ${etat(ok, bloquant)} |`),
  ...[...bugs, ...hotspots].map((n) => `\n- Nouveau constat : ${n}`),
  ...(m9.manquantes.length ? [`\nNouvelles lignes non testées : ${m9.manquantes.slice(0, 20).join(', ')}${m9.manquantes.length > 20 ? '…' : ''}`] : []), '',
  'Seuils : `docs/contrat-qualite.md`, section 4. M10 dépend du job de tests ; M13 et M7 du déploiement.', '',
].join('\n');

console.log(resume);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, resume);
for (const [id, nom, valeur, , ok, bloquant] of controles) {
  if (!ok) console.log(`::${bloquant ? 'error' : 'warning'}::${id} ${nom} : ${valeur}`);
}
process.exit(echecs.length ? 1 : 0);
