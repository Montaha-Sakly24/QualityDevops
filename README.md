# PFE Tracker

PFE Tracker aide à suivre les projets de fin d'études. L'étudiant y gère ses sprints, ses user stories, ses tâches, ses réunions et ses rapports. Ses encadrants suivent l'avancement et valident le travail.

Ce dépôt reprend une application existante pour améliorer sa qualité, sans ajouter de fonctionnalité métier. Le travail suit la démarche DMAIC : l'état de départ est le tag `v0-baseline`, l'état final sera le tag `v1-final`.

**Équipe :** Montaha Sakly (cheffe de projet), Wiem Assadi, Ismail Mohamed.

## Sommaire

1. [Technologies](#technologies)
2. [Lancer l'application avec Docker](#lancer-lapplication-avec-docker)
3. [Lancer l'application pour développer](#lancer-lapplication-pour-développer)
4. [Lancer les tests](#lancer-les-tests)
5. [Le pipeline](#le-pipeline)
6. [Les seuils du Quality Gate](#les-seuils-du-quality-gate)
7. [Ce qui protège la qualité](#ce-qui-protège-la-qualité)
8. [Contribuer](#contribuer)
9. [Refaire les mesures](#refaire-les-mesures)
10. [Organisation du dépôt](#organisation-du-dépôt)

## Technologies

| Partie | Outils |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express 5, TypeScript, Mongoose, Zod |
| Base de données | MongoDB 7 |
| Tests | Jest et Supertest (backend), Vitest et Testing Library (frontend) |
| Qualité et sécurité | SonarQube, Lighthouse, axe-core, `npm audit`, Gitleaks, OWASP ZAP, Dependabot |
| Livraison | Docker, Docker Compose, GitHub Actions, GitHub Container Registry |

## Lancer l'application avec Docker

**Prérequis :** Git et Docker avec Compose v2. Rien d'autre n'est à installer.

1. Récupérer le dépôt :

   ```sh
   git clone https://github.com/Montaha-Sakly24/QualityDevops.git
   cd QualityDevops
   ```

2. Copier `.env.example` en `.env`, puis remplacer les deux valeurs `a-remplacer` :

   ```sh
   cp .env.example .env
   ```

   | Variable | Rôle |
   |---|---|
   | `MONGO_USER`, `MONGO_PASSWORD` | Compte de la base de données (lettres et chiffres seulement) |
   | `JWT_SECRET` | Clé qui signe les jetons de connexion : une longue valeur aléatoire |
   | `HTTP_PORT` | Port de l'application, 8080 par défaut |
   | `VERSION` | Étiquette des images Docker, `local` par défaut |

   Le fichier `.env` contient des secrets : Git l'ignore, il ne doit jamais être commité.

3. Démarrer l'application :

   ```sh
   docker compose up --build
   ```

4. Ouvrir <http://localhost:8080>. La base est vide au premier lancement : il faut créer un compte depuis la page d'inscription.

| Adresse | Contenu |
|---|---|
| <http://localhost:8080> | Application |
| <http://localhost:8080/api-docs/> | Documentation de l'API (Swagger) |
| <http://localhost:8080/health> | État de l'API et de la base |

`docker compose down` arrête l'application et garde les données. `docker compose down -v` efface aussi les données.

## Lancer l'application pour développer

**Prérequis :** Node.js 22 et une base MongoDB 7 sur le port 27017. Avec Docker, la base se lance ainsi :

```sh
docker run -d --name pfe-mongo -p 127.0.0.1:27017:27017 mongo:7.0.28
```

1. Créer le fichier `backend-main/.env` :

   ```ini
   PORT=3000
   MONGODB_URI=mongodb://127.0.0.1:27017/pfe-tracker
   JWT_SECRET=a-remplacer
   ```

2. Lancer le backend dans un premier terminal :

   ```sh
   cd backend-main
   npm ci
   npm run seed
   npm start
   ```

   `npm run seed` ajoute des données de démonstration. Il se lance une seule fois, sur une base vide. Les comptes créés sont dans [`seed.ts`](backend-main/src/util/seed.ts) ; ils servent uniquement en local.

3. Lancer le frontend dans un second terminal :

   ```sh
   cd frontend-main
   npm ci
   npm run dev
   ```

4. Ouvrir <http://localhost:5173>.

## Lancer les tests

Les tests n'ont besoin ni de Docker ni d'une base installée : une base MongoDB temporaire est créée automatiquement. Avant le tout premier lancement, télécharger cette base depuis `backend-main` (environ 630 Mo sous Windows), après `npm ci` :

```sh
node -e "require('mongodb-memory-server-core').MongoBinary.getPath({version:'7.0.28'}).then(console.log)"
```

Sans cette étape, les tests d'intégration font le téléchargement eux-mêmes et échouent s'il dépasse 10 minutes. Si le téléchargement a été interrompu, supprimer le dossier `.cache/mongodb-binaries` du dossier personnel, puis recommencer.

| Commande | Dossier | Ce qui est testé |
|---|---|---|
| `npm run test:unit` | `backend-main` | Les règles métier et les cas d'erreur |
| `npm run test:integration` | `backend-main` | L'API : accès, requêtes invalides, parcours complets |
| `npm run test:coverage` | `backend-main` | Tous les tests du backend, avec la couverture |
| `npm test` | `frontend-main` | Les formulaires : une saisie invalide est bloquée et un message s'affiche |

## Le pipeline

Le pipeline est décrit dans [`ci.yml`](.github/workflows/ci.yml). Il se lance à chaque pull request et à chaque arrivée de code sur `develop` ou `main`. Si une étape échoue, les suivantes ne sont pas exécutées.

```mermaid
flowchart LR
  A[Build] --> B[Tests] --> C[Analyses] --> D[Quality Gate] --> E[Artefact]
  E -->|main seulement| F[Images Docker] --> G[Staging]
```

| Étape | Rôle |
|---|---|
| 1. Build | Compile le backend et le frontend |
| 2. Tests | Lance les tests du backend et des formulaires, puis publie la couverture du backend |
| 3. Analyses | SonarQube, `npm audit`, Gitleaks, Lighthouse et axe-core |
| 4. Quality Gate | Compare les résultats aux seuils du contrat et bloque en cas d'écart |
| 5. Artefact | Publie l'application compilée |
| 6. Images Docker | Construit deux images versionnées (`1.0.<numéro>`) et les envoie au registre de GitHub |
| 7. Staging | Déploie ces images avec [`deploy.sh`](scripts/deploy.sh), vérifie que `/health` répond 200, puis lance un scan de sécurité OWASP ZAP |

Si la nouvelle version ne répond pas, `deploy.sh` échoue et remet la version précédente quand il y en a une. Pour reconstruire le staging, voir [`docs/staging.md`](docs/staging.md).

## Les seuils du Quality Gate

Les seuils viennent du [contrat de qualité](docs/contrat-qualite.md), pas des valeurs par défaut des outils. Un seul écart bloque le pipeline.

| Mesure | Contrôle | Seuil |
|---|---|---|
| M1 | Vulnérabilités dans le code | 0 |
| M2 | Dépendances vulnérables, niveau *high* ou *critical* | 0 |
| M3 | Secrets dans les fichiers et dans l'historique Git | 0 |
| M5 | Nouveaux points de sécurité (*hotspots*) non revus | 0 |
| M8 | Nouveaux bugs | 0 |
| M9 | Couverture des lignes ajoutées ou modifiées dans le backend | au moins 60 % |
| M16 | Accessibilité Lighthouse, moyenne sur 6 écrans | au moins 80 |
| M17 | Problèmes d'accessibilité critiques | 0 |

Trois autres contrôles bloquent en dehors du Quality Gate :

- **M10, à l'étape 2 :** tous les tests doivent réussir. Ils vérifient aussi M4, M6, M11 et M15.
- **M13, à l'étape 7 :** `/health` doit répondre 200 après le déploiement.
- **M7, à l'étape 7 :** le scan ZAP ne doit trouver aucune alerte *High*. Il visite l'application sans se connecter : les écrans protégés ne sont pas couverts.

## Ce qui protège la qualité

- **Branches protégées :** sur `main` et `develop`, le Quality Gate doit être vert avant la fusion.
- **Revue :** une pull request est relue par un autre membre de l'équipe avant d'être fusionnée.
- **Seuils versionnés :** changer un seuil demande un commit sur le contrat de qualité, avec la raison dans le message.
- **Sécurité automatique :** `npm audit` et Gitleaks tournent à chaque pipeline, OWASP ZAP après chaque déploiement. Dependabot propose les mises à jour des dépendances.
- **Contrôle après déploiement :** une version qui ne répond pas n'est pas gardée en service.

## Contribuer

1. Partir de `develop` à jour et créer une branche par action :

   ```sh
   git switch develop
   git pull
   git switch -c feature/nom-de-l-action
   ```

   Utiliser `feature/` pour une action, `refactor/` pour une réorganisation du code.

2. Modifier le code et ajouter les tests qui correspondent. Les règles de code sont dans les guides du [backend](backend-main/CONTRIBUTING.md) et du [frontend](frontend-main/CONTRIBUTING.md).

3. Lancer les tests, puis faire un commit avec un message clair :

   | Préfixe | Usage |
   |---|---|
   | `feat:` | Nouvelle capacité technique |
   | `fix:` | Correction d'un défaut |
   | `refactor:` | Code réorganisé, même comportement |
   | `test:` | Ajout ou modification de tests |
   | `ci:` | Pipeline |
   | `docs:` | Documentation |
   | `chore:` | Entretien du dépôt |

4. Envoyer la branche et ouvrir une pull request **vers `develop`**.

5. Attendre que le pipeline soit vert et demander une relecture. La fusion se fait après l'accord d'un autre membre.

6. Pour livrer, ouvrir une pull request de `develop` vers `main`. La fusion lance le déploiement sur le staging.

**Si le pipeline est rouge :** ouvrir l'étape en échec dans l'onglet *Actions*. Pour le Quality Gate, le résumé donne la mesure, sa valeur et son seuil. Il faut corriger la cause, jamais baisser un seuil pour faire passer une pull request.

## Refaire les mesures

Les mesures se lancent dans Docker, avec les mêmes outils pour la v0 et la v1 :

```sh
docker compose -f infra/mesure/compose.yaml run --rm analyse
docker compose -f infra/mesure/compose.yaml run --rm --build web
```

Par défaut, elles portent sur `v0-baseline`. Le début de [`infra/mesure/compose.yaml`](infra/mesure/compose.yaml) explique comment mesurer une autre version. Les résultats avant/après sont dans le [tableau de bord](docs/tableau-de-bord.md).

## Organisation du dépôt

| Chemin | Contenu |
|---|---|
| `backend-main/`, `frontend-main/` | Code de l'application, tests et Dockerfile |
| `compose.yaml`, `.env.example` | Lancement de l'application complète |
| `.github/workflows/` | Pipeline et mesures automatiques |
| `infra/` | Quality Gate et environnement de mesure |
| `scripts/` | Déploiement et scripts de mesure |
| [`docs/contrat-qualite.md`](docs/contrat-qualite.md) | Mesures, outils et seuils |
| [`docs/tableau-de-bord.md`](docs/tableau-de-bord.md) | Comparaison v0 / v1 |
| [`docs/analyse/plan-action.md`](docs/analyse/plan-action.md) | Défauts, actions et responsables |
| `docs/mesures/` | Rapports des outils |
| [`docs/IA.md`](docs/IA.md) | Déclaration d'usage de l'IA |
