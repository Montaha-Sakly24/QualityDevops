# Measure — Métriques orientées objet et web

## Référence

Les mesures portent sur le tag `v0-baseline` (commit `330fa9b408c43e723311d58c0949ffbdc361a451`). L’API et le frontend sont exécutés à partir d’un worktree Git détaché sur ce commit.

## Métriques orientées objet

Le script parcourt l’arbre syntaxique des fichiers `.ts` et `.tsx` des deux dossiers `src/` avec TypeScript 5.9.3. Une classe correspond à une déclaration ou une expression de classe. Les schémas Mongoose, les interfaces et les composants React écrits comme fonctions restent hors du comptage. Les méthodes d’instance comprennent les méthodes déclarées et les propriétés d’instance initialisées par une fonction, comme les handlers des contrôleurs.

L’API du compilateur TypeScript a été retenue pour analyser la syntaxe TS/TSX du projet, reconnaître les membres de classe et résoudre les relations `extends` entre fichiers avec les configurations de l’application. La version du compilateur est verrouillée par `scripts/measure/package-lock.json`.

| Mesure | Backend | Frontend | Lecture |
| --- | ---: | ---: | --- |
| Nombre de classes | 20 | 11 | Les 31 classes correspondent au total de la fiche de cadrage. Côté frontend, elles représentent les services de l’application. |
| Nombre de méthodes d’instance | 106 | 56 | Le rapport par classe détaille la répartition entre services, contrôleurs et classes utilitaires. |
| DIT maximal | 1 | 0 | Seule `HttpError` hérite d’une classe, `Error`. Les 30 autres classes ont une profondeur de 0. L’héritage est peu utilisé à l’état zéro. |
| LCOM applicable | 1 classe | 0 classe | `SwaggerManager` obtient 0. Ses quatre méthodes accèdent toutes au champ `modules`, soit six paires avec un champ en commun. Le LCOM renseigne une seule classe et fournit peu d’information à l’échelle du projet. |

La profondeur DIT compte les liens `extends` depuis la classe jusqu’à la racine. Pour le LCOM de Chidamber et Kemerer, on applique `max(0, P − Q)`, où `P` désigne les paires de méthodes sans champ d’instance déclaré en commun et `Q` celles qui en partagent au moins un. Le calcul repose sur les accès directs à ces champs. Le rapport utilise `null` si la classe a moins de deux méthodes d’instance ou si aucune d’elles n’accède à un champ déclaré dans la classe.

**LCOM moyen v0 = 0 sur 1 classe mesurable parmi 31.** Les méthodes de contrôleurs tels que `DashboardController` et `AuthController` sont regroupées sans état d’instance. Le partage de champs renseigne peu sur la cohésion de ces classes. Le tableau de bord doit conserver le nombre de classes mesurables à côté de la moyenne pour interpréter la comparaison v0/v1.

**PF v0 non défini (0/0).** Le facteur de polymorphisme MOOD divise le nombre de redéfinitions par la somme, pour chaque classe, du nombre de nouvelles méthodes redéfinissables multiplié par son nombre de descendants. Le script compte les méthodes d’instance publiques ou protégées et les relations entre les classes du projet. `Error` appartient à l’environnement JavaScript et intervient dans le DIT de `HttpError`. Le projet ne présente aucune paire ancêtre-descendant interne. Le script mesure donc zéro redéfinition et zéro possibilité, puis exporte `null` pour le PF.

Ces mesures montrent que l’héritage est peu utilisé et que le LCOM couvre une faible part des classes. La duplication relevée par SonarQube (8,2 % des lignes, voir §3.3.4) fournit une piste de maintenabilité à examiner en phase Analyze.

[Rapport brut par classe](objet/metriques-objet.json) · [Chidamber et Kemerer, métriques orientées objet](https://sites.pitt.edu/~ckemerer/CK%20research%20papers/MetricForOOD_ChidamberKemerer94.pdf) · [Brito e Abreu et Melo, métriques MOOD](https://citeseerx.ist.psu.edu/document?doi=7c74387e81a0ddac1112f66c9c929dc2bb9e2c6f&repid=rep1&type=pdf)

## Métriques web

Le protocole utilise Lighthouse 13.7.0 en profil Desktop, Chromium 158.0.8127.0 et axe-core 4.14.1. Chaque route est auditée trois fois dans des contextes Chromium distincts. On retient la médiane par route et par catégorie, puis on calcule M16 en prenant la moyenne des six médianes d’accessibilité. Axe-core analyse le DOM après le premier passage sur chaque écran.

M16 est mesurée ici via l’API Node de Lighthouse, pilotée par Puppeteer pour ouvrir la session étudiante. Le contrat prévoit Lighthouse CI pour le Quality Gate. Lors de cette intégration, conserver les six écrans, le profil Desktop et l’agrégation décrite ici, puis contrôler la comparabilité en rejouant la mesure sur `v0-baseline`.

Le script ouvre une session étudiante via le formulaire de connexion avant chaque passage sur les écrans privés. Il récupère les identifiants du projet, du sprint et de la user story via l’API existante et les ajoute aux routes concernées. Chaque passage vérifie l’URL finale et le contenu attendu de la page. La base MongoDB est locale et temporaire. Le peuplement utilise le script de démonstration du commit de référence.

Le build backend réussit. Le JavaScript produit garde des imports relatifs sans extension, que Node.js ne résout pas directement en mode ES modules. Le runner lance donc les sources backend via `ts-node` avec `module=CommonJS`. La commande frontend `npm run build` échoue pendant `tsc -b` sur des déclarations inutilisées et une incompatibilité de props dans `UserStoriesPage.tsx`. Pour mesurer le frontend à partir du code intact, le script prépare le bundle avec `vite build` et le sert avec `vite preview`. Les sorties des commandes frontend sont disponibles dans [frontend-build.log](web/frontend-build.log) et [frontend-vite.log](web/frontend-vite.log).

| Écran | Performance /100 | Accessibilité /100 | Bonnes pratiques /100 | SEO /100 | LCP médian (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/login` | 100 | 98 | 100 | 82 | 209 |
| `/projects` | 100 | 88 | 100 | 82 | 296 |
| `/sprints` | 100 | 94 | 100 | 82 | 384 |
| `/user-stories` | 100 | 92 | 100 | 82 | 328 |
| `/tasks` | 100 | 89 | 100 | 82 | 405 |
| `/meetings` | 100 | 93 | 100 | 82 | 508 |

- **M16 — accessibilité Lighthouse.** La moyenne est de **92,33/100** et dépasse le seuil de 80 à l’état zéro. Les scores les plus faibles concernent Projects (88) et Tasks (89). Axe-core relève aussi des problèmes de contraste sur ces deux écrans.
- **M17 — violations critiques axe-core.** Cinq écrans présentent la règle critique `button-name`, avec **11 occurrences d’éléments** concernés au total. Le seuil de zéro violation critique est dépassé. Les occurrences sont comptées par écran, y compris si un composant apparaît sur plusieurs pages.
- **M18 — noms accessibles.** Les règles axe-core de nom couvrant les boutons et liens comptent **71 éléments conformes sur 82 occurrences testées (86,6 %)**. Le calcul additionne les nœuds des règles `button-name`, `link-name`, `aria-command-name`, `input-button-name` et `input-image-alt` dans les catégories `passes` et `violations` des exports axe. Aucun nœud de ces règles n’est classé `incomplete` dans les six rapports.
- **Performance et bonnes pratiques.** Les deux scores médians atteignent 100 sur chaque écran dans cette configuration locale. Le LCP varie de 209 à 508 ms. Les résultats décrivent le profil Desktop utilisé avec une base de démonstration locale. Le build Vite signale par ailleurs un bundle JavaScript d’environ 943 kB minifié (264 kB après compression gzip).
- **SEO.** Les six écrans obtiennent 82/100. L’absence de méta-description est relevée sur les six pages. Pour les pages privées, ce score décrit les contrôles techniques de Lighthouse sur le rendu authentifié.

[Synthèse et détail des trois passages par écran](web/synthese-web.json). Le dossier `web/` contient les 18 rapports Lighthouse et les 6 exports axe-core en JSON compressé.

## M14 — Nombre de clics

Les deux parcours sont exécutés via Projects avec un compte étudiant, sous Playwright 1.62.0 et Chromium 158.0.8127.0. On compte les clics sur les commandes de navigation et de validation. La saisie des champs est effectuée au clavier et les étapes de S3 utilisent le statut prérempli. La cible v1 du contrat est de trois clics au maximum. Le tableau indique le résultat après connexion et le total si la validation du formulaire de connexion est incluse.

| Scénario | Parcours après connexion | Clics depuis le tableau de bord | Clics avec validation de la connexion |
| --- | --- | ---: | ---: |
| S1 — Trouver le sprint en cours | Ouvrir le menu → Projects → Sample Project. La liste affiche Sprint 1 avec le statut In Progress. | **3** | **4** |
| S3 — Planifier une réunion | Ouvrir le menu → Projects → Manage Meetings → ouvrir Plan meeting → valider Plan meeting. La réunion est créée (HTTP 201) et apparaît dans la liste. | **5** | **6** |

Depuis le tableau de bord, S1 atteint la cible sur le parcours mesuré. S3 nécessite deux clics de plus que la cible. Le bouton Manage Meetings de la carte du projet et l’ouverture du formulaire sont deux étapes distinctes de ce parcours.

[Résultats bruts et actions comptées](web/m14-operabilite.json).

## Rejouer les mesures

Depuis la racine du dépôt, sur Linux x86-64 avec Node.js 24 et npm 11, exécuter les commandes suivantes. Le script web lance l’application localement sur les ports 3000 et 4173. Il utilise Chromium fourni par le paquet verrouillé, ainsi qu’un binaire MongoDB 7.0.28 téléchargé au premier lancement. Le chemin d’un binaire déjà disponible peut être fourni via `MONGOMS_SYSTEM_BINARY`.

```bash
git worktree add --detach ../pfe-baseline v0-baseline
npm ci --prefix scripts/measure --ignore-scripts --no-audit --no-fund
npm ci --prefix ../pfe-baseline/backend-main --no-audit --no-fund
npm ci --prefix ../pfe-baseline/frontend-main --no-audit --no-fund
node scripts/measure/objet.mjs ../pfe-baseline docs/mesures/v0/objet
node scripts/measure/web.mjs ../pfe-baseline docs/mesures/v0/web 3
node scripts/measure/web.mjs ../pfe-baseline docs/mesures/v0/web m14
```
